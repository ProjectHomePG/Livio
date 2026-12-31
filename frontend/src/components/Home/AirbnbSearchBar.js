"use client";

import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  Search,
  MapPin,
  X,
  Navigation,
  Building2,
  GraduationCap,
  TrainFront,
  Loader2,
  ArrowRight,
  Star,
  Calendar,
  Clock,
  Users,
  Minus,
  Plus,
} from 'lucide-react';
import { usePreferences } from '@/context/PreferencesContext';
import { pgService } from '@/services/pgService';
import { getCurrentCoords } from '@/utils/geolocation';

export const LOCATION_CATEGORIES = {
  cities: [
    { city: 'Bengaluru', label: 'Bengaluru', sub: 'Koramangala, HSR, Indiranagar', icon: Building2 },
    { city: 'Delhi', label: 'Delhi NCR', sub: 'North Campus, Gurgaon, Noida', icon: Building2 },
    { city: 'Mumbai', label: 'Mumbai', sub: 'Powai, Andheri, Bandra', icon: Building2 },
    { city: 'Pune', label: 'Pune', sub: 'Hinjewadi, Kharadi, Viman Nagar', icon: Building2 },
    { city: 'Hyderabad', label: 'Hyderabad', sub: 'HITEC City, Madhapur, Gachibowli', icon: Building2 },
    { city: 'Chennai', label: 'Chennai', sub: 'OMR, Guindy, Velachery', icon: Building2 },
  ],
  techparks: [
    { city: 'Manyata', label: 'Manyata Tech Park', sub: 'Nagawara, Bengaluru', icon: Building2 },
    { city: 'Whitefield', label: 'ITPL & Whitefield', sub: 'EPIP Zone, Bengaluru', icon: Building2 },
    { city: 'Gurugram', label: 'DLF Cyber City', sub: 'CyberHub MNCs, Gurugram', icon: Building2 },
    { city: 'Hinjewadi', label: 'Hinjewadi IT Park', sub: 'Phase 1, 2, 3, Pune', icon: Building2 },
    { city: 'HITEC City', label: 'HITEC City', sub: 'Cyberabad, Hyderabad', icon: Building2 },
    { city: 'Noida', label: 'Sector 62', sub: 'Blue Line Metro, Noida', icon: TrainFront },
  ],
  colleges: [
    { city: 'Delhi', label: 'DU North Campus', sub: 'Kamla Nagar, GTB Nagar', icon: GraduationCap },
    { city: 'Koramangala', label: 'Christ University', sub: 'Koramangala, Bengaluru', icon: GraduationCap },
    { city: 'Powai', label: 'IIT Bombay', sub: 'Powai Lake, Mumbai', icon: GraduationCap },
    { city: 'Pune', label: 'Symbiosis', sub: 'Viman Nagar, Pune', icon: GraduationCap },
  ],
};

const QUICK_POPULAR = [
  ...LOCATION_CATEGORIES.cities,
  ...LOCATION_CATEGORIES.techparks.slice(0, 3),
];

const DURATION_OPTIONS = [
  { id: '1m', label: '1 Month', months: 1, tag: 'Short stay' },
  { id: '3m', label: '3 Months', months: 3, tag: 'Internship' },
  { id: '6m', label: '6 Months', months: 6, tag: 'Semester' },
  { id: '12m', label: '12+ Months', months: 12, tag: 'Best rate' },
  { id: 'flex', label: 'Flexible', months: 0, tag: 'Open-ended' },
];

const TIME_SLOTS = [
  { id: 'morning', label: 'Morning', sub: '9 AM – 12 PM' },
  { id: 'afternoon', label: 'Afternoon', sub: '12 PM – 4 PM' },
  { id: 'evening', label: 'Evening', sub: '4 PM – 8 PM' },
  { id: 'flexible', label: 'Flexible', sub: 'Anytime' },
];

function computeCheckOut(startDateStr, months) {
  if (!months || months <= 0) return '';
  const base = startDateStr ? new Date(`${startDateStr}T00:00:00`) : new Date();
  if (Number.isNaN(base.getTime())) return '';
  base.setMonth(base.getMonth() + months);
  return base.toISOString().split('T')[0];
}

function formatShortDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export default function AirbnbSearchBar() {
  const router = useRouter();
  const {
    searchParams,
    setSearchParams,
    isSearchModalOpen,
    setIsSearchModalOpen,
    setUserCoords,
    formatPrice,
  } = usePreferences();

  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState('where'); // 'where' | 'stay' | 'who'
  const [location, setLocation] = useState(searchParams?.location || '');
  const [checkIn, setCheckIn] = useState(searchParams?.checkIn || '');
  const [checkOut, setCheckOut] = useState(searchParams?.checkOut || '');
  const [duration, setDuration] = useState(searchParams?.duration || '');
  const [visitTime, setVisitTime] = useState(searchParams?.visitTime || '');
  const [guestCount, setGuestCount] = useState(searchParams?.guests || 1);
  const [sharingType, setSharingType] = useState(searchParams?.sharing || 'ALL');
  const [genderType, setGenderType] = useState(searchParams?.gender || 'ALL');
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState(null);

  const [suggestions, setSuggestions] = useState({ pgs: [], locations: [] });
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);
  const debounceTimerRef = useRef(null);
  const inputRef = useRef(null);

  const todayIso = new Date().toISOString().split('T')[0];

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isSearchModalOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      const t = setTimeout(() => {
        if (activeTab === 'where') inputRef.current?.focus();
      }, 60);
      return () => {
        clearTimeout(t);
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isSearchModalOpen, activeTab]);

  useEffect(() => {
    if (searchParams) {
      if (searchParams.location !== undefined) setLocation(searchParams.location);
      if (searchParams.checkIn !== undefined) setCheckIn(searchParams.checkIn);
      if (searchParams.checkOut !== undefined) setCheckOut(searchParams.checkOut);
      if (searchParams.duration !== undefined) setDuration(searchParams.duration);
      if (searchParams.visitTime !== undefined) setVisitTime(searchParams.visitTime);
      if (searchParams.guests !== undefined) setGuestCount(searchParams.guests || 1);
      if (searchParams.sharing !== undefined) setSharingType(searchParams.sharing);
      if (searchParams.gender !== undefined) setGenderType(searchParams.gender);
    }
  }, [searchParams]);

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape' && isSearchModalOpen) {
        setIsSearchModalOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSearchModalOpen, setIsSearchModalOpen]);

  useEffect(() => {
    const q = (location || '').trim();
    if (!q || q.length < 2 || q === 'Near Me') {
      setSuggestions({ pgs: [], locations: [] });
      setIsLoadingSuggestions(false);
      return;
    }

    setIsLoadingSuggestions(true);
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    debounceTimerRef.current = setTimeout(async () => {
      try {
        const results = await pgService.getSuggestions(q, 5);
        const lowerQ = q.toLowerCase();
        const localMatches = QUICK_POPULAR.filter(
          (item) =>
            item.label.toLowerCase().includes(lowerQ) ||
            item.city.toLowerCase().includes(lowerQ) ||
            (item.sub && item.sub.toLowerCase().includes(lowerQ))
        );

        const mergedLocations = [...(results.locations || [])];
        localMatches.forEach((lm) => {
          if (!mergedLocations.some((l) => (l.label || l.name || '').toLowerCase() === lm.label.toLowerCase())) {
            mergedLocations.push({ name: lm.city, label: lm.label, sub: lm.sub });
          }
        });

        setSuggestions({
          pgs: results.pgs || [],
          locations: mergedLocations.slice(0, 4),
        });
      } catch {
        setSuggestions({ pgs: [], locations: [] });
      } finally {
        setIsLoadingSuggestions(false);
      }
    }, 220);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [location]);

  const handleUseCurrentLocation = async () => {
    setGpsLoading(true);
    setGpsError(null);
    try {
      const coords = await getCurrentCoords({ timeout: 8000 });
      setUserCoords(coords);
      setLocation('Near Me');
      setActiveTab('stay');
    } catch (err) {
      setGpsError(err?.message || 'Could not access your location. Please type a city instead.');
    } finally {
      setGpsLoading(false);
    }
  };

  const handlePickDuration = (opt) => {
    if (duration === opt.id) {
      setDuration('');
      setCheckOut('');
      return;
    }
    setDuration(opt.id);
    if (opt.months > 0) {
      setCheckOut(computeCheckOut(checkIn || todayIso, opt.months));
    } else {
      setCheckOut('');
    }
  };

  const handleCheckInChange = (val) => {
    setCheckIn(val);
    const activeDur = DURATION_OPTIONS.find((d) => d.id === duration);
    if (activeDur && activeDur.months > 0 && val) {
      setCheckOut(computeCheckOut(val, activeDur.months));
    }
  };

  const openTab = (tab) => {
    setActiveTab(tab);
    setIsSearchModalOpen(true);
  };

  const handleSearch = (e, overrideLocation) => {
    if (e) e.preventDefault();
    const targetLoc = overrideLocation !== undefined ? overrideLocation : location;
    const params = new URLSearchParams();
    if (targetLoc.trim() && targetLoc !== 'Near Me') params.set('query', targetLoc.trim());
    if (targetLoc === 'Near Me') params.set('nearme', '1');
    if (sharingType !== 'ALL') params.set('sharing', sharingType);
    if (genderType !== 'ALL') params.set('gender', genderType);
    if (checkIn) params.set('checkIn', checkIn);
    if (checkOut) params.set('checkOut', checkOut);
    if (duration) params.set('duration', duration);
    if (visitTime) params.set('visitTime', visitTime);
    if (guestCount > 1) params.set('guests', String(guestCount));

    setSearchParams((prev) => ({
      ...prev,
      location: targetLoc,
      checkIn,
      checkOut,
      duration,
      visitTime,
      guests: guestCount,
      sharing: sharingType,
      gender: genderType,
    }));

    setIsSearchModalOpen(false);
    router.push(`/search?${params.toString()}`);
  };

  const handleClear = () => {
    setLocation('');
    setCheckIn('');
    setCheckOut('');
    setDuration('');
    setVisitTime('');
    setGuestCount(1);
    setSharingType('ALL');
    setGenderType('ALL');
    setGpsError(null);
    setSuggestions({ pgs: [], locations: [] });
  };

  const durationObj = DURATION_OPTIONS.find((d) => d.id === duration);
  const timeObj = TIME_SLOTS.find((t) => t.id === visitTime);

  const stayPillSummary = (() => {
    const parts = [];
    if (checkIn) parts.push(formatShortDate(checkIn));
    if (durationObj) parts.push(durationObj.label.replace(' Months', ' mo').replace(' Month', ' mo'));
    else if (checkOut) parts.push(`to ${formatShortDate(checkOut)}`);
    if (!parts.length && timeObj) parts.push(timeObj.label);
    return parts.join(' · ') || 'Duration & Time';
  })();

  const whoPillSummary = (() => {
    const parts = [];
    if (genderType === 'MALE') parts.push('Boys');
    else if (genderType === 'FEMALE') parts.push('Girls');
    else if (genderType === 'UNISEX') parts.push('Co-live');
    if (sharingType !== 'ALL') parts.push(sharingType[0] + sharingType.slice(1).toLowerCase());
    if (guestCount > 1) parts.push(`${guestCount} beds`);
    return parts.join(' · ') || 'Add preferences';
  })();

  const isQueryMode = location.trim().length >= 2 && location.trim() !== 'Near Me';

  const modalContent =
    isSearchModalOpen && mounted ? (
      <div
        className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in"
        onClick={() => setIsSearchModalOpen(false)}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Search PG stays"
          onClick={(e) => e.stopPropagation()}
          className="relative w-full h-[94dvh] sm:h-auto sm:max-h-[88dvh] sm:max-w-2xl bg-white dark:bg-slate-900 rounded-t-[2rem] sm:rounded-3xl shadow-2xl border border-stone-200 dark:border-slate-800 flex flex-col overflow-hidden animate-sheet-up sm:animate-in sm:zoom-in-95"
        >
          {/* Mobile drag handle */}
          <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
            <span className="w-10 h-1 rounded-full bg-stone-300 dark:bg-slate-700" />
          </div>

          {/* Header + Segmented Step Tabs */}
          <div className="px-4 sm:px-6 pt-2 sm:pt-4 pb-3 border-b border-stone-100 dark:border-slate-800 shrink-0 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white tracking-tight">
                  Find your PG stay
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Pick location, move-in duration &amp; preferred time slot
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsSearchModalOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-stone-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500 cursor-pointer transition-colors"
                aria-label="Close search"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-stone-100 dark:bg-slate-800/80">
              {[
                { id: 'where', label: 'Where', icon: MapPin, badge: Boolean(location) },
                { id: 'stay', label: 'Duration & Time', icon: Calendar, badge: Boolean(checkIn || duration || visitTime) },
                { id: 'who', label: 'Preferences', icon: Users, badge: genderType !== 'ALL' || sharingType !== 'ALL' || guestCount > 1 },
              ].map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`relative flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-[11px] sm:text-xs font-bold transition-all duration-200 cursor-pointer active:scale-[0.97] ${
                      active
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-primary-600 dark:text-primary-400' : ''}`} />
                    <span className="truncate">{t.label}</span>
                    {t.badge && !active && (
                      <span className="w-1.5 h-1.5 rounded-full bg-teal-500 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5 no-scrollbar">
            {/* TAB 1: WHERE */}
            {activeTab === 'where' && (
              <div className="space-y-4 animate-fade-in">
                <div className="space-y-2.5">
                  <div className="flex items-center bg-stone-50 dark:bg-slate-800 rounded-2xl border border-stone-200 dark:border-slate-700 px-3.5 py-3 focus-within:ring-4 focus-within:ring-primary-500/15 focus-within:border-primary-500 transition-all">
                    {isLoadingSuggestions ? (
                      <Loader2 className="w-4.5 h-4.5 text-primary-500 animate-spin mr-3 shrink-0" />
                    ) : (
                      <Search className="w-4.5 h-4.5 text-slate-400 mr-3 shrink-0" />
                    )}
                    <input
                      ref={inputRef}
                      type="text"
                      enterKeyHint="search"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSearch(e);
                      }}
                      placeholder="City, locality, college, or PG name..."
                      className="w-full bg-transparent text-sm font-semibold text-slate-900 dark:text-white placeholder-slate-400 outline-none"
                    />
                    {location && (
                      <button
                        type="button"
                        onClick={() => setLocation('')}
                        className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                        aria-label="Clear location"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleUseCurrentLocation}
                    disabled={gpsLoading}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-teal-50/80 dark:bg-teal-950/30 border border-teal-200/80 dark:border-teal-800/60 text-left hover:bg-teal-50 dark:hover:bg-teal-950/50 transition-colors cursor-pointer active:scale-[0.99]"
                  >
                    <span className="flex items-center gap-2.5 text-xs font-bold text-teal-800 dark:text-teal-300">
                      <Navigation className={`w-4 h-4 ${gpsLoading ? 'animate-spin' : ''}`} />
                      {gpsLoading ? 'Finding your location...' : 'Use my current location (Near Me)'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  </button>

                  {gpsError && (
                    <p className="text-[11px] font-semibold text-rose-500 px-1">{gpsError}</p>
                  )}
                </div>

                {isQueryMode ? (
                  <div className="space-y-3 animate-fade-in">
                    {suggestions.locations.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Matching Locations
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {suggestions.locations.map((loc, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => {
                                setLocation(loc.name || loc.label);
                                setActiveTab('stay');
                              }}
                              className="flex items-center gap-2.5 p-2.5 rounded-2xl border border-stone-200/80 dark:border-slate-800 hover:border-primary-400 hover:bg-primary-50/40 dark:hover:bg-primary-950/20 text-left transition-all cursor-pointer"
                            >
                              <MapPin className="w-4 h-4 text-primary-500 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                  {loc.label || loc.name}
                                </div>
                                {loc.sub && (
                                  <div className="text-[10px] text-slate-400 truncate">{loc.sub}</div>
                                )}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {suggestions.pgs.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Matching PG Stays
                        </span>
                        <div className="space-y-2">
                          {suggestions.pgs.map((pg) => {
                            const primaryImg =
                              pg.images?.find((img) => img.isPrimary)?.url || pg.images?.[0]?.url;
                            const startingPrice =
                              pg.priceTriple || pg.priceDouble || pg.priceSingle || pg.price || 8000;
                            return (
                              <button
                                key={pg.id}
                                type="button"
                                onClick={() => {
                                  setIsSearchModalOpen(false);
                                  router.push(`/property/${encodeURIComponent(pg.slug)}`);
                                }}
                                className="w-full flex items-center gap-3 p-2 rounded-2xl border border-stone-200/80 dark:border-slate-800 hover:border-primary-400 hover:bg-stone-50 dark:hover:bg-slate-800/60 text-left transition-all cursor-pointer"
                              >
                                {primaryImg ? (
                                  <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-stone-100 dark:bg-slate-800 shrink-0">
                                    <Image
                                      src={primaryImg}
                                      alt={pg.title}
                                      fill
                                      sizes="48px"
                                      unoptimized={!primaryImg.includes('.supabase.co/') && !primaryImg.includes('images.unsplash.com/')}
                                      className="object-cover"
                                    />
                                  </div>
                                ) : (
                                  <div className="w-12 h-12 rounded-xl bg-stone-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                                    <Building2 className="w-5 h-5 text-slate-400" />
                                  </div>
                                )}
                                <div className="flex-1 min-w-0">
                                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                    {pg.title}
                                  </div>
                                  <div className="text-[10px] text-slate-400 truncate">{pg.city}</div>
                                </div>
                                <div className="text-right shrink-0 pr-1">
                                  <div className="text-xs font-black text-slate-900 dark:text-white">
                                    {formatPrice(startingPrice)}
                                  </div>
                                  {pg.rating > 0 && (
                                    <div className="flex items-center justify-end gap-0.5 text-[10px] font-bold text-amber-500">
                                      <Star className="w-2.5 h-2.5 fill-current" />
                                      {Number(pg.rating).toFixed(1)}
                                    </div>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {!isLoadingSuggestions && suggestions.pgs.length === 0 && suggestions.locations.length === 0 && (
                      <p className="text-xs text-slate-500 text-center py-4">
                        No instant matches for &quot;{location}&quot;. Tap <strong>Search Stays</strong> to browse all results.
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Popular Cities &amp; Hubs
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {QUICK_POPULAR.map((item, idx) => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setLocation(item.city);
                              setActiveTab('stay');
                            }}
                            className="flex items-center gap-2.5 p-2.5 rounded-2xl border border-stone-200/80 dark:border-slate-800 hover:border-primary-400 hover:bg-stone-50 dark:hover:bg-slate-800/60 text-left transition-all cursor-pointer active:scale-[0.98]"
                          >
                            <div className="w-8 h-8 rounded-xl bg-stone-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 shrink-0">
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {item.label}
                              </div>
                              <div className="text-[10px] text-slate-400 truncate">{item.sub}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: DURATION, MOVE-IN/OUT DATES & PREFERRED TIME */}
            {activeTab === 'stay' && (
              <div className="space-y-5 animate-fade-in">
                {/* Quick Duration Presets */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-primary-500" />
                      Stay Duration
                    </span>
                    {duration && (
                      <button
                        type="button"
                        onClick={() => { setDuration(''); setCheckOut(''); }}
                        className="text-[11px] font-bold text-primary-600 dark:text-primary-400 cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {DURATION_OPTIONS.map((opt) => {
                      const active = duration === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handlePickDuration(opt)}
                          className={`p-3 rounded-2xl border text-center transition-all cursor-pointer active:scale-95 ${
                            active
                              ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-md'
                              : 'bg-stone-50/70 dark:bg-slate-800/60 border-stone-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-primary-400'
                          }`}
                        >
                          <div className="text-xs font-black">{opt.label}</div>
                          <div className={`text-[10px] mt-0.5 ${active ? 'text-slate-300 dark:text-slate-600' : 'text-slate-400'}`}>
                            {opt.tag}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Move-in & Move-out Dates */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label htmlFor="pg-checkin" className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Move-in Date
                    </label>
                    <input
                      id="pg-checkin"
                      type="date"
                      min={todayIso}
                      value={checkIn}
                      onChange={(e) => handleCheckInChange(e.target.value)}
                      className="w-full px-3.5 py-3 rounded-2xl border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white outline-none focus:border-primary-500 focus:ring-4 focus:ring-primary-500/15 transition-all"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="pg-checkout" className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Move-out Date <span className="font-normal text-slate-400">(optional)</span>
                    </label>
                    <input
                      id="pg-checkout"
                      type="date"
                      min={checkIn || todayIso}
                      value={checkOut}
                      onChange={(e) => {
                        setCheckOut(e.target.value);
                        if (e.target.value) setDuration('');
                      }}
                      className="w-full px-3.5 py-3 rounded-2xl border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white outline-none focus:border-primary-500 focus:ring-4 focus:ring-primary-500/15 transition-all"
                    />
                  </div>
                </div>

                {/* Preferred Visit / Move-in Time Slot */}
                <div className="space-y-2.5">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-teal-500" />
                    Preferred Visit / Move-in Time
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {TIME_SLOTS.map((slot) => {
                      const active = visitTime === slot.id;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => setVisitTime(active ? '' : slot.id)}
                          className={`p-3 rounded-2xl border text-left transition-all cursor-pointer active:scale-95 ${
                            active
                              ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/40 ring-2 ring-teal-500/20 text-teal-900 dark:text-teal-200'
                              : 'border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 hover:border-teal-400'
                          }`}
                        >
                          <div className="text-xs font-extrabold">{slot.label}</div>
                          <div className="text-[10px] text-slate-400 mt-0.5">{slot.sub}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Quick Live Summary */}
                {(checkIn || checkOut || durationObj || timeObj) && (
                  <div className="p-3.5 rounded-2xl bg-gradient-to-r from-primary-50/80 via-white to-teal-50/80 dark:from-primary-950/30 dark:via-slate-800/50 dark:to-teal-950/30 border border-stone-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      Your stay plan:{' '}
                      <strong className="text-slate-900 dark:text-white">
                        {checkIn ? formatShortDate(checkIn) : 'Flexible start'}
                        {checkOut ? ` to ${formatShortDate(checkOut)}` : ''}
                        {durationObj ? ` (${durationObj.label})` : ''}
                        {timeObj ? ` · ${timeObj.label}` : ''}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('who')}
                      className="font-bold text-primary-600 dark:text-primary-400 hover:underline cursor-pointer"
                    >
                      Next: Preferences
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: WHO / PREFERENCES */}
            {activeTab === 'who' && (
              <div className="space-y-5 animate-fade-in">
                {/* Residents / Beds counter */}
                <div className="flex items-center justify-between p-4 rounded-2xl bg-stone-50 dark:bg-slate-800/70 border border-stone-200/80 dark:border-slate-700">
                  <div>
                    <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                      Residents / Beds Needed
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Booking solo or moving in with friends/colleagues
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={guestCount <= 1}
                      onClick={() => setGuestCount(Math.max(1, guestCount - 1))}
                      aria-label="Decrease beds"
                      className="w-8 h-8 rounded-full border border-stone-300 dark:border-slate-600 flex items-center justify-center text-slate-700 dark:text-slate-200 disabled:opacity-30 hover:border-slate-900 dark:hover:border-white cursor-pointer transition-colors"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-5 text-center text-sm font-black text-slate-900 dark:text-white">
                      {guestCount}
                    </span>
                    <button
                      type="button"
                      onClick={() => setGuestCount(Math.min(10, guestCount + 1))}
                      aria-label="Increase beds"
                      className="w-8 h-8 rounded-full border border-stone-300 dark:border-slate-600 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:border-slate-900 dark:hover:border-white cursor-pointer transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Gender Policy */}
                <div className="space-y-2">
                  <span className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Who is it for?
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: 'ALL', label: 'Any Stay' },
                      { id: 'MALE', label: 'Boys Only' },
                      { id: 'FEMALE', label: 'Girls Only' },
                      { id: 'UNISEX', label: 'Co-Living' },
                    ].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setGenderType(item.id)}
                        className={`py-2.5 px-3 rounded-2xl text-xs font-bold border transition-all cursor-pointer active:scale-95 ${
                          genderType === item.id
                            ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-sm'
                            : 'bg-white dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-stone-200 dark:border-slate-700 hover:border-slate-400'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Room Sharing */}
                <div className="space-y-2">
                  <span className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Room Sharing
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: 'ALL', label: 'Any Room' },
                      { id: 'SINGLE', label: 'Private Single' },
                      { id: 'DOUBLE', label: 'Double Share' },
                      { id: 'TRIPLE', label: 'Triple Share' },
                    ].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSharingType(item.id)}
                        className={`py-2.5 px-3 rounded-2xl text-xs font-bold border transition-all cursor-pointer active:scale-95 ${
                          sharingType === item.id
                            ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-sm'
                            : 'bg-white dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-stone-200 dark:border-slate-700 hover:border-slate-400'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Sticky Footer */}
          <div className="flex items-center justify-between px-5 py-3.5 border-t border-stone-100 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={handleClear}
              className="text-xs font-bold text-slate-600 dark:text-slate-300 underline hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Clear all
            </button>
            <button
              type="button"
              onClick={(e) => handleSearch(e)}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-r from-primary-500 to-rose-600 hover:from-primary-600 hover:to-rose-700 text-white font-bold text-xs sm:text-sm shadow-lg shadow-primary-500/25 active:scale-95 transition-all cursor-pointer"
            >
              <Search className="w-4 h-4 stroke-[2.5]" />
              <span>Search Stays</span>
            </button>
          </div>
        </div>
      </div>
    ) : null;

  return (
    <div className="relative w-full flex justify-center">
      {/* Desktop: Segmented pill with Where | Duration & Time | Preferences */}
      <div className="hidden md:flex items-center w-full max-w-[540px] bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-full p-1 pl-2 shadow-sm hover:shadow-md transition-all">
        <button
          type="button"
          onClick={() => openTab('where')}
          className="flex-1 min-w-0 px-3 py-1.5 rounded-full hover:bg-stone-100 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer"
        >
          <span className="block text-xs font-bold text-slate-900 dark:text-white truncate">
            {location || 'Anywhere'}
          </span>
        </button>

        <span className="h-5 w-px bg-stone-200 dark:bg-slate-700 shrink-0" />

        <button
          type="button"
          onClick={() => openTab('stay')}
          className="shrink-0 px-3 py-1.5 rounded-full hover:bg-stone-100 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer"
        >
          <span className={`block text-xs font-semibold whitespace-nowrap ${checkIn || duration || visitTime ? 'text-teal-700 dark:text-teal-400 font-bold' : 'text-slate-600 dark:text-slate-300'}`}>
            {stayPillSummary}
          </span>
        </button>

        <span className="h-5 w-px bg-stone-200 dark:bg-slate-700 shrink-0" />

        <button
          type="button"
          onClick={() => openTab('who')}
          className="shrink-0 px-3 py-1.5 rounded-full hover:bg-stone-100 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer"
        >
          <span className={`block text-xs whitespace-nowrap ${genderType !== 'ALL' || sharingType !== 'ALL' || guestCount > 1 ? 'text-primary-600 dark:text-primary-400 font-bold' : 'text-slate-500 dark:text-slate-400'}`}>
            {whoPillSummary}
          </span>
        </button>

        <button
          type="button"
          onClick={() => openTab('where')}
          aria-label="Open PG search"
          className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-500 to-rose-600 text-white flex items-center justify-center shrink-0 shadow-sm hover:scale-105 active:scale-95 transition-transform cursor-pointer"
        >
          <Search className="w-3.5 h-3.5 stroke-[2.5]" />
        </button>
      </div>

      {/* Mobile: compact pill showing destination + duration/time hint */}
      <button
        type="button"
        onClick={() => openTab('where')}
        aria-label="Open search"
        className="flex md:hidden items-center gap-2.5 bg-stone-50 dark:bg-slate-800/90 border border-stone-200 dark:border-slate-700 rounded-full py-1.5 pl-2 pr-3 shadow-xs w-full text-left active:scale-[0.98] transition-transform cursor-pointer"
      >
        <span className="w-7 h-7 rounded-full bg-gradient-to-br from-primary-500 to-rose-600 text-white flex items-center justify-center shrink-0 shadow-sm">
          <Search className="w-3.5 h-3.5 stroke-[2.5]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-extrabold text-slate-900 dark:text-white truncate leading-tight">
            {location || 'Where to stay?'}
          </span>
          <span className="block text-[10px] text-slate-500 dark:text-slate-400 truncate leading-tight">
            {stayPillSummary} · {whoPillSummary}
          </span>
        </span>
      </button>

      {mounted && typeof document !== 'undefined' && modalContent && createPortal(modalContent, document.body)}
    </div>
  );
}
