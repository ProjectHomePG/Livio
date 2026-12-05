"use client";

import React, { useEffect, useMemo, useState } from 'react';
import pgService from '../../services/pgService';
import CategoryBar from './CategoryBar';
import LocationOptionsBar from './LocationOptionsBar';
import PGGrid from '../Search/PGGrid';
import FilterModal from './FilterModal';
import MapView from '../Search/MapView';
import InspirationFooter from './InspirationFooter';
import LoadingSkeleton from '../Shared/LoadingSkeleton';
import { usePreferences } from '../../context/PreferencesContext';
import { MapPin, X, Navigation } from 'lucide-react';
import { getCurrentCoords } from '../../utils/geolocation';

function distanceKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function HomePage({ initialPgs = [] }) {
  const {
    isFilterModalOpen,
    setIsFilterModalOpen,
    activeNavTab,
    selectedLocation,
    setSelectedLocation,
    userCoords,
    setUserCoords,
    isMapView,
    setIsMapView,
  } = usePreferences();

  const [pgs, setPgs] = useState(initialPgs);
  const [loading, setLoading] = useState(initialPgs.length === 0);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [activeFilters, setActiveFilters] = useState(null);
  const [locating, setLocating] = useState(false);

  const hasNearMeCoords =
    selectedLocation !== 'near_me' ||
    (userCoords && typeof userCoords.lat === 'number' && typeof userCoords.lng === 'number');

  // Hydrate full inventory from Supabase in background so filtering/GPS works across all cities
  useEffect(() => {
    let mounted = true;
    async function loadData() {
      try {
        const data = await pgService.getAll();
        if (mounted && Array.isArray(data) && data.length > 0) {
          setPgs(data);
        }
      } catch (err) {
        if (mounted) {
          console.warn('Background PG inventory sync skipped:', err?.message || err);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadData();
    return () => {
      mounted = false;
    };
  }, []);

  // Handle location option selection
  const handleSelectLocation = (locId, coords) => {
    setSelectedLocation(locId);
    if (coords) {
      setUserCoords(coords);
    }
  };

  // Re-request GPS when near-me is active but coords are missing
  const handleEnableLocation = async () => {
    setLocating(true);
    try {
      const coords = await getCurrentCoords();
      setUserCoords(coords);
    } catch {
      // stays on the prompt so the user can retry
    } finally {
      setLocating(false);
    }
  };

  // Pre-compute lowercase search haystacks once so filtering 1,600+ listings is instantaneous
  const indexedPgs = useMemo(
    () =>
      pgs.map((pg) => ({
        pg,
        cityLower: (pg.city || '').toLowerCase(),
        addrLower: (pg.address || '').toLowerCase(),
        titleLower: (pg.title || '').toLowerCase(),
        descLower: (pg.description || '').toLowerCase(),
      })),
    [pgs]
  );

  // Filter listings based on location, active category & filter modal settings
  const filteredPgs = useMemo(() => {
    let items = indexedPgs;

    // 1. Location Filter
    if (selectedLocation === 'near_me') {
      if (userCoords && typeof userCoords.lat === 'number') {
        return items
          .filter(({ pg }) => typeof pg.latitude === 'number' && typeof pg.longitude === 'number')
          .map(({ pg }) => ({
            ...pg,
            distance: distanceKm(userCoords.lat, userCoords.lng, pg.latitude, pg.longitude),
          }))
          .sort((a, b) => a.distance - b.distance);
      }
      return [];
    } else if (selectedLocation && selectedLocation !== 'all') {
      const query = selectedLocation.toLowerCase();
      items = items.filter(
        ({ cityLower, addrLower, titleLower }) =>
          cityLower.includes(query) || addrLower.includes(query) || titleLower.includes(query)
      );
    }

    // 2. Category Filter
    if (selectedCategory && selectedCategory !== 'all') {
      items = items.filter(({ pg, descLower, titleLower, addrLower }) => {
        const price = pg.priceTriple || pg.priceDouble || pg.priceSingle || pg.price || 0;

        switch (selectedCategory) {
          case 'single':
            return (
              pg.sharingType === 'SINGLE' ||
              (pg.priceSingle && pg.priceSingle > 0) ||
              descLower.includes('single')
            );
          case 'shared':
            return (
              pg.sharingType === 'DOUBLE' ||
              pg.sharingType === 'TRIPLE' ||
              descLower.includes('sharing')
            );
          case 'metro':
            return (
              descLower.includes('metro') ||
              titleLower.includes('metro') ||
              addrLower.includes('metro')
            );
          case 'techpark':
            return (
              descLower.includes('tech') ||
              descLower.includes('park') ||
              descLower.includes('itpl') ||
              titleLower.includes('tech') ||
              addrLower.includes('tech')
            );
          case 'luxury':
            return price >= 14000 || (pg.rating ?? 0) >= 4.85;
          case 'food':
            return (
              descLower.includes('food') ||
              descLower.includes('meal') ||
              descLower.includes('breakfast') ||
              descLower.includes('mess')
            );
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
            return (
              descLower.includes('student') ||
              descLower.includes('college') ||
              descLower.includes('campus')
            );
          default:
            return true;
        }
      });
    }

    // 3. Modal Filters
    if (activeFilters) {
      if (activeFilters.placeType && activeFilters.placeType !== 'ALL') {
        items = items.filter(({ pg }) => pg.sharingType === activeFilters.placeType);
      }
      if (activeFilters.gender && activeFilters.gender !== 'ALL') {
        items = items.filter(({ pg }) => pg.genderType === activeFilters.gender);
      }
      if (activeFilters.minPrice) {
        const min = Number(activeFilters.minPrice);
        items = items.filter(
          ({ pg }) => (pg.priceTriple || pg.priceDouble || pg.price || 0) >= min
        );
      }
      if (activeFilters.maxPrice) {
        const max = Number(activeFilters.maxPrice);
        items = items.filter(
          ({ pg }) => (pg.priceTriple || pg.priceDouble || pg.price || 0) <= max
        );
      }
      if (Array.isArray(activeFilters.amenities) && activeFilters.amenities.length > 0) {
        items = items.filter(({ descLower, titleLower }) =>
          activeFilters.amenities.every((am) => {
            if (am === 'food') return descLower.includes('food') || descLower.includes('meal') || descLower.includes('mess');
            if (am === 'ac') return descLower.includes('ac') || descLower.includes('air condition');
            if (am === 'wifi') return descLower.includes('wifi') || descLower.includes('wi-fi') || descLower.includes('internet');
            if (am === 'washroom') return descLower.includes('washroom') || descLower.includes('bathroom') || descLower.includes('attached');
            if (am === 'parking') return descLower.includes('parking');
            if (am === 'gym') return descLower.includes('gym') || descLower.includes('fitness');
            if (am === 'housekeeping') return descLower.includes('clean') || descLower.includes('housekeeping');
            if (am === 'tv') return descLower.includes('tv') || descLower.includes('television');
            if (am === 'fridge') return descLower.includes('fridge') || descLower.includes('refrigerator');
            return descLower.includes(am) || titleLower.includes(am);
          })
        );
      }
    }

    return items.map(({ pg }) => pg);
  }, [indexedPgs, selectedLocation, userCoords, selectedCategory, activeFilters]);

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-slate-900 transition-colors">
      {/* 1. Sticky Category & Convenient Locations Bar */}
      <div className="sticky top-16 sm:top-20 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-xs">
        <CategoryBar
          selectedCategory={selectedCategory}
          onSelectCategory={(catId) => setSelectedCategory(catId)}
        />
        <LocationOptionsBar
          selectedLocation={selectedLocation}
          onSelectLocation={handleSelectLocation}
        />
      </div>

      {/* Main Container */}
      <div className="flex-1 w-full max-w-[2520px] mx-auto px-3 sm:px-6 md:px-10 xl:px-20 pt-3 sm:pt-4 pb-24 md:pb-16">
        {/* Active Location Filter Banner (if filtering by specific location) */}
        {selectedLocation && selectedLocation !== 'all' && (
          <div className="mb-4 flex items-center justify-between p-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 animate-in fade-in duration-200">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
              {selectedLocation === 'near_me' ? (
                <>
                  <Navigation className="w-4 h-4 text-primary-500 animate-pulse" />
                  <span>
                    {hasNearMeCoords
                      ? 'Stays sorted by closest distance to your live location'
                      : 'Enable location to sort stays by distance'}
                  </span>
                </>
              ) : (
                <>
                  <MapPin className="w-4 h-4 text-primary-500" />
                  <span>Showing stays in {selectedLocation} ({filteredPgs.length} available)</span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSelectedLocation('all')}
              className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white underline cursor-pointer"
            >
              <span>View all</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Content View: Clean Grid or Interactive Map */}
        {isMapView ? (
          <div className="py-4">
            <div className="mb-4 flex items-center justify-between">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Showing {filteredPgs.length} stays on interactive map
              </div>
              <button
                type="button"
                onClick={() => setIsMapView(false)}
                className="text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline cursor-pointer"
              >
                Switch to list view
              </button>
            </div>
            <MapView pgs={filteredPgs} height="h-[75vh]" />
          </div>
        ) : (
          <div className="pt-2">
            {loading ? (
              <LoadingSkeleton type="GRID" count={12} />
            ) : filteredPgs.length > 0 ? (
              <PGGrid pgs={filteredPgs} />
            ) : selectedLocation === 'near_me' && !hasNearMeCoords ? (
              <div className="py-20 text-center max-w-md mx-auto space-y-4">
                <div className="w-16 h-16 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto text-primary-500">
                  <Navigation className="w-8 h-8" />
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  See stays near you
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Allow location access and we&apos;ll list the closest PGs first, with walking distances.
                </p>
                <button
                  type="button"
                  onClick={handleEnableLocation}
                  disabled={locating}
                  className="px-5 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white font-bold text-xs cursor-pointer transition-colors"
                >
                  {locating ? 'Locating...' : 'Enable location'}
                </button>
              </div>
            ) : (
              <div className="py-20 text-center max-w-md mx-auto space-y-4">
                <div className="w-16 h-16 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto text-slate-400">
                  <MapPin className="w-8 h-8" />
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  No stays found in {selectedLocation}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Try switching to another nearby locality or exploring All India.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedLocation('all');
                    setSelectedCategory('all');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-xs"
                >
                  Clear location filter
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. Filter Modal */}
      <FilterModal
        isOpen={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        onApplyFilters={(filters) => setActiveFilters(filters)}
        totalCount={filteredPgs.length}
      />

      {/* 3. Inspiration Pre-Footer */}
      <InspirationFooter />
    </div>
  );
}
