"use client";

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { MapPin, X, Navigation, Calendar, Clock, Users } from 'lucide-react';
import pgService from '@/services/pgService';
import CategoryBar from '../Home/CategoryBar';
import LocationOptionsBar from '../Home/LocationOptionsBar';
import PGGrid from './PGGrid';
import FilterModal from '../Home/FilterModal';
import MapView from './MapView';
import LoadingSkeleton from '../Shared/LoadingSkeleton';
import { usePreferences } from '@/context/PreferencesContext';
import { getCurrentCoords } from '@/utils/geolocation';
import { trackSearch } from '@/lib/analytics';

function distanceKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const DURATION_LABELS = {
  '1m': '1 Month',
  '3m': '3 Months',
  '6m': '6 Months',
  '12m': '12+ Months',
  flex: 'Flexible',
};

const TIME_LABELS = {
  morning: 'Morning (9 AM–12 PM)',
  afternoon: 'Afternoon (12–4 PM)',
  evening: 'Evening (4–8 PM)',
  flexible: 'Flexible Time',
};

function matchesCategory(pg, category) {
  if (!category || category === 'all') return true;
  const descLower = (pg.description || '').toLowerCase();
  const titleLower = (pg.title || '').toLowerCase();
  const addrLower = (pg.address || '').toLowerCase();
  const price = pg.priceTriple || pg.priceDouble || pg.priceSingle || pg.price || 0;

  switch (category) {
    case 'single':
      return pg.sharingType === 'SINGLE' || (pg.priceSingle && pg.priceSingle > 0) || descLower.includes('single');
    case 'shared':
      return pg.sharingType === 'DOUBLE' || pg.sharingType === 'TRIPLE' || descLower.includes('sharing');
    case 'metro':
      return descLower.includes('metro') || titleLower.includes('metro') || addrLower.includes('metro');
    case 'techpark':
      return descLower.includes('tech') || descLower.includes('park') || descLower.includes('itpl') || titleLower.includes('tech') || addrLower.includes('tech');
    case 'luxury':
      return price >= 14000 || (pg.rating ?? 0) >= 4.85;
    case 'food':
      return descLower.includes('food') || descLower.includes('meal') || descLower.includes('breakfast') || descLower.includes('mess');
    case 'ac':
      return descLower.includes('ac') || descLower.includes('air condition');
    case 'female':
      return pg.genderType === 'FEMALE';
    case 'male':
      return pg.genderType === 'MALE';
    case 'coliving':
      return pg.genderType === 'UNISEX' || descLower.includes('coliving');
    case 'budget':
      return price > 0 && price <= 9000;
    case 'top_rated':
      return (pg.rating ?? 0) >= 4.6;
    case 'students':
      return descLower.includes('student') || descLower.includes('college') || descLower.includes('campus');
    default:
      return true;
  }
}

export default function SearchPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryParam = searchParams.get('query') || '';
  const nearMeParam = searchParams.get('nearme') === '1';
  const sharingParam = searchParams.get('sharing') || 'ALL';
  const genderParam = searchParams.get('gender') || 'ALL';
  const minPriceParam = searchParams.get('minPrice') || '';
  const maxPriceParam = searchParams.get('maxPrice') || '';
  const checkInParam = searchParams.get('checkIn') || '';
  const checkOutParam = searchParams.get('checkOut') || '';
  const durationParam = searchParams.get('duration') || '';
  const visitTimeParam = searchParams.get('visitTime') || '';
  const guestsParam = Number(searchParams.get('guests') || 1) || 1;
  const sortParam = searchParams.get('sort') || 'DEFAULT';

  const {
    isFilterModalOpen,
    setIsFilterModalOpen,
    userCoords,
    setUserCoords,
    isMapView,
    setIsMapView,
    setSearchParams,
  } = usePreferences();

  const [filters, setFilters] = useState({
    query: queryParam,
    sharing: sharingParam,
    gender: genderParam,
    minPrice: minPriceParam,
    maxPrice: maxPriceParam,
    amenities: [],
    sortBy: sortParam,
  });

  const [selectedCategory, setSelectedCategory] = useState('all');
  const [rawResults, setRawResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isNearMeMode, setIsNearMeMode] = useState(nearMeParam);
  const [locating, setLocating] = useState(false);

  const hasNearMeCoords =
    !isNearMeMode ||
    (userCoords && typeof userCoords.lat === 'number' && typeof userCoords.lng === 'number');

  // Sync from URL params into local state and context
  useEffect(() => {
    setFilters((prev) => ({
      ...prev,
      query: queryParam,
      sharing: sharingParam,
      gender: genderParam,
      minPrice: minPriceParam,
      maxPrice: maxPriceParam,
      sortBy: sortParam,
    }));
    setSearchParams((prev) => ({
      ...prev,
      location: nearMeParam ? 'Near Me' : queryParam,
      sharing: sharingParam,
      gender: genderParam,
      checkIn: checkInParam,
      checkOut: checkOutParam,
      duration: durationParam,
      visitTime: visitTimeParam,
      guests: guestsParam,
    }));
    if (nearMeParam) {
      setIsNearMeMode(true);
    } else if (queryParam) {
      setIsNearMeMode(false);
    }
  }, [
    queryParam,
    nearMeParam,
    sharingParam,
    genderParam,
    minPriceParam,
    maxPriceParam,
    checkInParam,
    checkOutParam,
    durationParam,
    visitTimeParam,
    guestsParam,
    sortParam,
    setSearchParams,
  ]);

  const performSearch = useCallback(async (currentFilters) => {
    setLoading(true);
    setError(null);
    try {
      trackSearch(currentFilters.query, currentFilters);
      const data = await pgService.search(currentFilters.query || '', currentFilters);
      let list = data || [];
      if (isNearMeMode) {
        if (userCoords && typeof userCoords.lat === 'number') {
          list = list
            .filter((p) => typeof p.latitude === 'number' && typeof p.longitude === 'number')
            .map((p) => ({
              ...p,
              distance: distanceKm(userCoords.lat, userCoords.lng, p.latitude, p.longitude),
            }))
            .sort((a, b) => a.distance - b.distance);
        } else {
          list = [];
        }
      }
      setRawResults(list);
    } catch (err) {
      console.error('Search error:', err);
      setError('Failed to fetch results. Please try again.');
      setRawResults([]);
    } finally {
      setLoading(false);
    }
  }, [isNearMeMode, userCoords]);

  useEffect(() => {
    performSearch(filters);
  }, [filters, performSearch]);

  // Apply category + amenities + sorting client-side with zero extra network requests
  const results = useMemo(() => {
    let list = rawResults.filter((pg) => matchesCategory(pg, selectedCategory));

    if (Array.isArray(filters.amenities) && filters.amenities.length > 0) {
      list = list.filter((pg) => {
        const hay = `${pg.description || ''} ${pg.title || ''}`.toLowerCase();
        return filters.amenities.every((am) => {
          if (am === 'food') return hay.includes('food') || hay.includes('meal') || hay.includes('mess');
          if (am === 'ac') return hay.includes('ac') || hay.includes('air condition');
          if (am === 'wifi') return hay.includes('wifi') || hay.includes('wi-fi') || hay.includes('internet');
          if (am === 'washroom') return hay.includes('washroom') || hay.includes('bathroom') || hay.includes('attached');
          if (am === 'parking') return hay.includes('parking');
          if (am === 'gym') return hay.includes('gym') || hay.includes('fitness');
          if (am === 'housekeeping') return hay.includes('clean') || hay.includes('housekeeping');
          if (am === 'tv') return hay.includes('tv') || hay.includes('television');
          if (am === 'fridge') return hay.includes('fridge') || hay.includes('refrigerator');
          return hay.includes(am);
        });
      });
    }

    if (filters.sortBy === 'PRICE_LOW_HIGH') {
      list = [...list].sort(
        (a, b) => (a.priceTriple || a.priceDouble || a.price || 0) - (b.priceTriple || b.priceDouble || b.price || 0)
      );
    } else if (filters.sortBy === 'PRICE_HIGH_LOW') {
      list = [...list].sort(
        (a, b) => (b.priceTriple || b.priceDouble || b.price || 0) - (a.priceTriple || a.priceDouble || a.price || 0)
      );
    } else if (filters.sortBy === 'RATING') {
      list = [...list].sort((a, b) => (b.rating || 0) - (a.rating || 0));
    }

    return list;
  }, [rawResults, selectedCategory, filters.amenities, filters.sortBy]);

  const handleSelectLocation = (locId, coords) => {
    if (locId === 'all') {
      setIsNearMeMode(false);
      router.push('/search');
    } else if (locId === 'near_me') {
      setIsNearMeMode(true);
      if (coords) setUserCoords(coords);
      setFilters((prev) => ({ ...prev, query: '' }));
    } else {
      setIsNearMeMode(false);
      router.push(`/search?query=${encodeURIComponent(locId)}`);
    }
  };

  const handleEnableLocation = async () => {
    setLocating(true);
    try {
      const coords = await getCurrentCoords();
      setUserCoords(coords);
    } catch {
      // stays on prompt
    } finally {
      setLocating(false);
    }
  };

  const handleApplyModalFilters = (modalFilters) => {
    setFilters((prev) => ({
      ...prev,
      sharing: modalFilters.placeType || 'ALL',
      gender: modalFilters.gender || 'ALL',
      minPrice: modalFilters.minPrice || '',
      maxPrice: modalFilters.maxPrice || '',
      amenities: Array.isArray(modalFilters.amenities) ? modalFilters.amenities : [],
    }));
  };

  const hasStayPlan = Boolean(checkInParam || checkOutParam || durationParam || visitTimeParam || guestsParam > 1);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--background)] transition-colors">
      <div className="sticky top-16 sm:top-20 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-xs">
        <CategoryBar
          selectedCategory={selectedCategory}
          onSelectCategory={(catId) => setSelectedCategory(catId)}
        />
      </div>
      <LocationOptionsBar
        selectedLocation={isNearMeMode ? 'near_me' : (filters.query || 'all')}
        onSelectLocation={handleSelectLocation}
      />

      <div className="flex-1 w-full max-w-[2520px] mx-auto px-3 sm:px-6 md:px-10 xl:px-20 pt-4 sm:pt-6 pb-28 md:pb-16">
        {/* Subheader bar */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between pb-5 border-b border-stone-200 dark:border-slate-800 gap-4">
          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2 tracking-tight">
              {isNearMeMode ? (
                <>
                  <Navigation className="w-5 h-5 text-teal-500 animate-pulse" />
                  Stays Near Your Location
                </>
              ) : filters.query ? (
                <>
                  <MapPin className="w-5 h-5 text-primary-500" />
                  Stays in {filters.query}
                </>
              ) : (
                'All Verified Stays & Co-Living Homes'
              )}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Showing <strong className="text-slate-800 dark:text-slate-200">{results.length}</strong> PG stay{results.length !== 1 ? 's' : ''} ready for move-in
            </p>

            {/* Stay Duration & Time Chips */}
            {hasStayPlan && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {checkInParam && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 border border-primary-200/70 dark:border-primary-900/50 text-[11px] font-bold">
                    <Calendar className="w-3 h-3" />
                    Move-in: {checkInParam}{checkOutParam ? ` to ${checkOutParam}` : ''}
                  </span>
                )}
                {durationParam && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border border-teal-200/70 dark:border-teal-900/50 text-[11px] font-bold">
                    {DURATION_LABELS[durationParam] || durationParam}
                  </span>
                )}
                {visitTimeParam && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/70 dark:border-amber-900/50 text-[11px] font-bold">
                    <Clock className="w-3 h-3" />
                    {TIME_LABELS[visitTimeParam] || visitTimeParam}
                  </span>
                )}
                {guestsParam > 1 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold">
                    <Users className="w-3 h-3" />
                    {guestsParam} beds
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <select
              aria-label="Sort stays"
              value={filters.sortBy}
              onChange={(e) => setFilters((prev) => ({ ...prev, sortBy: e.target.value }))}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 outline-none cursor-pointer focus:border-primary-500"
            >
              <option value="DEFAULT">Sort: Recommended</option>
              <option value="PRICE_LOW_HIGH">Rent: Low to High</option>
              <option value="PRICE_HIGH_LOW">Rent: High to Low</option>
              <option value="RATING">Top Rated First</option>
            </select>

            {(filters.query || isNearMeMode || selectedCategory !== 'all' || hasStayPlan) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  handleSelectLocation('all');
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-stone-200 dark:border-slate-700 hover:bg-stone-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <span>Clear all</span>
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="mt-4 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold">
            {error}
          </div>
        )}

        {isMapView ? (
          <div className="py-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Showing {results.length} stays on interactive map
              </div>
              <button
                type="button"
                onClick={() => setIsMapView(false)}
                className="text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline cursor-pointer"
              >
                Switch to list view
              </button>
            </div>
            <MapView pgs={results} height="h-[75vh]" />
          </div>
        ) : (
          <div className="pt-6">
            {loading ? (
              <LoadingSkeleton type="GRID" count={12} />
            ) : isNearMeMode && !hasNearMeCoords ? (
              <div className="text-center py-24 max-w-md mx-auto">
                <Navigation className="w-12 h-12 text-teal-500 mx-auto mb-4" />
                <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                  See stays near you
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                  Allow location access and we&apos;ll list the closest PGs first, with distances.
                </p>
                <button
                  type="button"
                  onClick={handleEnableLocation}
                  disabled={locating}
                  className="px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-bold text-xs cursor-pointer transition-colors"
                >
                  {locating ? 'Locating...' : 'Enable location'}
                </button>
              </div>
            ) : results.length > 0 ? (
              <PGGrid pgs={results} />
            ) : (
              <div className="text-center py-24 max-w-md mx-auto">
                <MapPin className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-4" />
                <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                  No results found
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                  Try changing your location, switching category, or clearing filters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    handleSelectLocation('all');
                  }}
                  className="px-6 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-xs cursor-pointer"
                >
                  Clear all filters
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <FilterModal
        isOpen={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        onApplyFilters={handleApplyModalFilters}
        totalCount={results.length}
      />
    </div>
  );
}
