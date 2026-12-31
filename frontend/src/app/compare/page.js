"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  GitCompareArrows,
  X,
  Plus,
  Star,
  MapPin,
  ShieldCheck,
  Search,
  MailQuestion,
  Trash2,
  Zap,
  Utensils,
  Sparkles,
  Wifi,
  Snowflake,
  TrainFront,
  CheckCircle2,
  HelpCircle,
  CalendarCheck,
  SlidersHorizontal,
  Building2,
  Trophy,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import pgService from '@/services/pgService';
import { usePreferences } from '@/context/PreferencesContext';

function distanceKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getLowestRent(pg) {
  const vals = [pg.priceTriple, pg.priceDouble, pg.priceSingle, pg.price]
    .map(Number)
    .filter((v) => Number.isFinite(v) && v > 0);
  return vals.length ? Math.min(...vals) : 0;
}

function getFeatureFlags(pg) {
  const text = `${pg.description || ''} ${pg.title || ''} ${(pg.amenities || []).map((a) => a.name).join(' ')}`.toLowerCase();
  return {
    food: /food|meal|mess|breakfast|tiffin/.test(text),
    wifi: /wifi|wi-fi|internet|broadband/.test(text),
    ac: /\bac\b|air condition/.test(text),
    metro: /metro|station|transit/.test(text),
  };
}

function formatCurrency(val) {
  return `₹${Number(val || 0).toLocaleString('en-IN')}`;
}

function BoolPill({ ok, okLabel = 'Included', fallbackLabel = 'Ask owner' }) {
  if (ok) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200/70 dark:border-teal-800/60 text-[11px] font-bold whitespace-nowrap">
        <CheckCircle2 className="w-3 h-3 shrink-0" />
        {okLabel}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-stone-100 dark:bg-slate-800 text-stone-500 dark:text-slate-400 border border-stone-200/70 dark:border-slate-700 text-[11px] font-semibold whitespace-nowrap">
      <HelpCircle className="w-3 h-3 shrink-0" />
      {fallbackLabel}
    </span>
  );
}

const COST_PRESETS = [
  { id: 'minimal', label: 'Minimal', elec: 400, food: 0, laundry: 200 },
  { id: 'standard', label: 'Standard', elec: 800, food: 0, laundry: 400 },
  { id: 'comfort', label: 'Full Meals', elec: 1200, food: 3500, laundry: 600 },
];

export default function ComparePage() {
  const { compareIds, toggleCompare, clearCompare, userCoords } = usePreferences();
  const [mounted, setMounted] = useState(false);
  const [allPgs, setAllPgs] = useState([]);
  const [loading, setLoading] = useState(true);

  // Picker modal state
  const [pickerOpen, setPickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [cityFilter, setCityFilter] = useState('ALL');

  // Controls
  const [highlightDiffs, setHighlightDiffs] = useState(false);
  const [showCostPanel, setShowCostPanel] = useState(false);
  const [estElectricity, setEstElectricity] = useState(800);
  const [estFood, setEstFood] = useState(0);
  const [estLaundry, setEstLaundry] = useState(400);

  // Mobile 2-up active pair selection
  const [mobilePair, setMobilePair] = useState([0, 1]);

  useEffect(() => {
    setMounted(true);
    let active = true;
    pgService
      .getAll()
      .then((list) => {
        if (active && Array.isArray(list)) setAllPgs(list);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!pickerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') setPickerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [pickerOpen]);

  const comparedPgs = useMemo(() => {
    const map = new Map(allPgs.map((p) => [p.id, p]));
    return compareIds.map((id) => map.get(id)).filter(Boolean);
  }, [allPgs, compareIds]);

  const cities = useMemo(() => {
    const set = new Set();
    allPgs.forEach((p) => {
      if (p.city) set.add(p.city);
    });
    return Array.from(set).sort();
  }, [allPgs]);

  const pickerCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPgs
      .filter((p) => !compareIds.includes(p.id))
      .filter((p) => (cityFilter === 'ALL' ? true : p.city === cityFilter))
      .filter((p) =>
        q ? `${p.title || ''} ${p.city || ''} ${p.address || ''}`.toLowerCase().includes(q) : true
      )
      .slice(0, 24);
  }, [allPgs, compareIds, cityFilter, searchQuery]);

  const livingExtras = Number(estElectricity || 0) + Number(estFood || 0) + Number(estLaundry || 0);

  const costStats = useMemo(() => {
    if (!comparedPgs.length) return { min: 0, max: 0, bestId: null, topRatedId: null };
    const totals = comparedPgs.map((pg) => ({
      id: pg.id,
      total: getLowestRent(pg) + Number(pg.maintenanceCharges || 0) + livingExtras,
      rating: Number(pg.rating || 0),
    }));
    const min = Math.min(...totals.map((t) => t.total));
    const max = Math.max(...totals.map((t) => t.total));
    const best = totals.find((t) => t.total === min);
    const maxRating = Math.max(...totals.map((t) => t.rating));
    const topRated = maxRating > 0 ? totals.find((t) => t.rating === maxRating) : null;
    return {
      min,
      max,
      bestId: comparedPgs.length > 1 ? best?.id : null,
      topRatedId: comparedPgs.length > 1 ? topRated?.id : null,
    };
  }, [comparedPgs, livingExtras]);

  const sections = useMemo(() => {
    const getTotal = (pg) => getLowestRent(pg) + Number(pg.maintenanceCharges || 0) + livingExtras;

    return [
      {
        title: 'Pricing & Monthly Cost',
        rows: [
          {
            key: 'totalCost',
            label: 'Est. Total Monthly Cost',
            sub: `Includes ${formatCurrency(livingExtras)} extras`,
            compareVal: (pg) => getTotal(pg),
            emphasize: true,
            render: (pg) => {
              const total = getTotal(pg);
              const isBest = pg.id === costStats.bestId;
              const pct = costStats.max > 0 ? Math.max(18, Math.round((total / costStats.max) * 100)) : 50;
              return (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`text-base sm:text-lg font-black tabular-nums ${isBest ? 'text-teal-700 dark:text-teal-400' : 'text-slate-900 dark:text-white'}`}>
                      {formatCurrency(total)}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-400">/mo</span>
                    {isBest && (
                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-teal-100 dark:bg-teal-950/70 text-teal-800 dark:text-teal-300 text-[9px] font-black uppercase">
                        <Trophy className="w-2.5 h-2.5" />
                        Lowest
                      </span>
                    )}
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-stone-200/80 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${isBest ? 'bg-teal-500' : 'bg-indigo-500/75'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            },
          },
          {
            key: 'lowestRent',
            label: 'Starting Rent / mo',
            compareVal: (pg) => getLowestRent(pg),
            render: (pg) => {
              const v = getLowestRent(pg);
              return <span className="font-extrabold tabular-nums">{v ? formatCurrency(v) : 'On Request'}</span>;
            },
          },
          {
            key: 'single',
            label: 'Single Sharing / mo',
            compareVal: (pg) => pg.priceSingle || 0,
            render: (pg) => (
              <span className={`tabular-nums ${pg.priceSingle ? 'font-semibold' : 'text-slate-400'}`}>
                {pg.priceSingle ? formatCurrency(pg.priceSingle) : 'N/A'}
              </span>
            ),
          },
          {
            key: 'double',
            label: 'Double Sharing / mo',
            compareVal: (pg) => pg.priceDouble || 0,
            render: (pg) => (
              <span className={`tabular-nums ${pg.priceDouble ? 'font-semibold' : 'text-slate-400'}`}>
                {pg.priceDouble ? formatCurrency(pg.priceDouble) : 'N/A'}
              </span>
            ),
          },
          {
            key: 'triple',
            label: 'Triple Sharing / mo',
            compareVal: (pg) => pg.priceTriple || 0,
            render: (pg) => (
              <span className={`tabular-nums ${pg.priceTriple ? 'font-semibold' : 'text-slate-400'}`}>
                {pg.priceTriple ? formatCurrency(pg.priceTriple) : 'N/A'}
              </span>
            ),
          },
          {
            key: 'deposit',
            label: 'Security Deposit',
            compareVal: (pg) => Number(pg.depositAmount || 5000),
            render: (pg) => (
              <span className="font-semibold tabular-nums">{formatCurrency(pg.depositAmount || 5000)}</span>
            ),
          },
          {
            key: 'maintenance',
            label: 'Maintenance Charges',
            compareVal: (pg) => Number(pg.maintenanceCharges || 0),
            render: (pg) => (
              <span className="tabular-nums">
                {Number(pg.maintenanceCharges || 0) > 0 ? formatCurrency(pg.maintenanceCharges) : 'None listed'}
              </span>
            ),
          },
        ],
      },
      {
        title: 'Rooms & Resident Policy',
        rows: [
          {
            key: 'gender',
            label: 'Resident Policy',
            compareVal: (pg) => pg.genderType || 'UNISEX',
            render: (pg) => {
              const g = (pg.genderType || 'UNISEX').toUpperCase();
              const tone =
                g === 'MALE'
                  ? 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60'
                  : g === 'FEMALE'
                  ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60'
                  : 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/60';
              return (
                <span className={`inline-block px-2.5 py-1 rounded-full border text-[11px] font-bold ${tone}`}>
                  {g === 'MALE' ? 'Boys Only' : g === 'FEMALE' ? 'Girls Only' : 'Co-Living / Unisex'}
                </span>
              );
            },
          },
          {
            key: 'sharing',
            label: 'Primary Sharing',
            compareVal: (pg) => pg.sharingType || '',
            render: (pg) => <span className="font-semibold capitalize">{(pg.sharingType || 'Single & Double').toLowerCase()}</span>,
          },
        ],
      },
      {
        title: 'Amenities & Connectivity',
        rows: [
          {
            key: 'food',
            label: 'Food / Meals',
            icon: Utensils,
            compareVal: (pg) => getFeatureFlags(pg).food,
            render: (pg) => <BoolPill ok={getFeatureFlags(pg).food} okLabel="Mentioned" fallbackLabel="Confirm" />,
          },
          {
            key: 'wifi',
            label: 'High-Speed Wi-Fi',
            icon: Wifi,
            compareVal: (pg) => getFeatureFlags(pg).wifi,
            render: (pg) => <BoolPill ok={getFeatureFlags(pg).wifi} okLabel="Available" fallbackLabel="Confirm" />,
          },
          {
            key: 'ac',
            label: 'AC Rooms',
            icon: Snowflake,
            compareVal: (pg) => getFeatureFlags(pg).ac,
            render: (pg) => <BoolPill ok={getFeatureFlags(pg).ac} okLabel="Available" fallbackLabel="Confirm" />,
          },
          {
            key: 'metro',
            label: 'Metro / Transit',
            icon: TrainFront,
            compareVal: (pg) => getFeatureFlags(pg).metro,
            render: (pg) => <BoolPill ok={getFeatureFlags(pg).metro} okLabel="Nearby" fallbackLabel="Check map" />,
          },
          {
            key: 'distance',
            label: 'Distance (GPS)',
            icon: MapPin,
            compareVal: (pg) => pg.city || '',
            render: (pg) => {
              if (userCoords && typeof pg.latitude === 'number' && typeof pg.longitude === 'number') {
                const d = distanceKm(userCoords.lat, userCoords.lng, pg.latitude, pg.longitude);
                return (
                  <span className="font-bold text-teal-700 dark:text-teal-400">
                    {d < 1 ? `${Math.round(d * 1000)} m away` : `${d.toFixed(1)} km away`}
                  </span>
                );
              }
              return <span className="text-slate-600 dark:text-slate-300">{pg.city || 'Enable GPS'}</span>;
            },
          },
        ],
      },
      {
        title: 'Ratings, Verification & Rules',
        rows: [
          {
            key: 'rating',
            label: 'Ratings & Reviews',
            compareVal: (pg) => pg.rating || 0,
            render: (pg) => {
              const isTop = pg.id === costStats.topRatedId;
              if (!(pg.rating > 0)) return <span className="text-slate-400 text-[11px]">No ratings yet</span>;
              return (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200/70 dark:border-amber-800/60 font-black text-amber-700 dark:text-amber-300 text-[11px]">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                    {Number(pg.rating).toFixed(1)}
                    <span className="font-semibold opacity-75">({pg.reviewsCount || 0})</span>
                  </span>
                  {isTop && (
                    <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full bg-amber-500 text-white">
                      Top
                    </span>
                  )}
                </div>
              );
            },
          },
          {
            key: 'status',
            label: 'Verification Status',
            compareVal: (pg) => pg.status || '',
            render: (pg) => (
              <span className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 font-bold text-[11px]">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                {pg.status === 'APPROVED' ? 'Verified Active' : pg.status}
              </span>
            ),
          },
          {
            key: 'rules',
            label: 'House Rules & Notice',
            compareVal: (pg) => pg.rules || 'Standard',
            render: (pg) => (
              <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-3">
                {pg.rules || 'Standard PG rules apply. Confirm notice period and visitor policy with the host.'}
              </p>
            ),
          },
        ],
      },
    ];
  }, [livingExtras, costStats, userCoords]);

  // Mobile pair normalization
  const mobilePgs = useMemo(() => {
    if (comparedPgs.length <= 2) return comparedPgs;
    const i0 = Math.min(mobilePair[0], comparedPgs.length - 1);
    let i1 = Math.min(mobilePair[1], comparedPgs.length - 1);
    if (i1 === i0) i1 = (i0 + 1) % comparedPgs.length;
    return [comparedPgs[i0], comparedPgs[i1]];
  }, [comparedPgs, mobilePair]);

  const pickerModal =
    pickerOpen && mounted ? (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Add PG to compare"
        onClick={() => setPickerOpen(false)}
        className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full sm:max-w-2xl h-[88dvh] sm:h-auto sm:max-h-[82dvh] bg-white dark:bg-slate-900 rounded-t-[2rem] sm:rounded-3xl border border-stone-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden animate-sheet-up sm:animate-in sm:zoom-in-95"
        >
          <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
            <span className="w-10 h-1 rounded-full bg-stone-300 dark:bg-slate-700" />
          </div>

          <div className="px-5 py-4 border-b border-stone-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
            <div>
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                Add PG to Compare ({compareIds.length}/4)
              </h2>
              <p className="text-[11px] text-slate-500">
                Select any property to add it to your side-by-side matrix.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              className="w-8 h-8 rounded-full hover:bg-stone-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500 cursor-pointer"
              aria-label="Close picker"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-5 py-3 border-b border-stone-100 dark:border-slate-800 flex flex-col sm:flex-row gap-2 shrink-0 bg-stone-50/70 dark:bg-slate-950/40">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search PG name, locality, or city..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 text-xs font-semibold outline-none focus:border-indigo-500"
              />
            </div>
            <select
              aria-label="Filter by city"
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 text-xs font-bold outline-none cursor-pointer sm:w-44"
            >
              <option value="ALL">All Cities</option>
              {cities.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 content-start pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            {loading ? (
              <p className="col-span-full text-center text-xs text-slate-400 py-8">Loading properties...</p>
            ) : pickerCandidates.length === 0 ? (
              <p className="col-span-full text-center text-xs text-slate-400 py-8">No matching properties found.</p>
            ) : (
              pickerCandidates.map((pg) => {
                const thumb = pg.images?.[0]?.url;
                return (
                  <button
                    key={pg.id}
                    type="button"
                    onClick={() => {
                      toggleCompare(pg.id);
                      if (compareIds.length >= 3) setPickerOpen(false);
                    }}
                    className="group flex items-center gap-3 p-2.5 rounded-2xl border border-stone-200/80 dark:border-slate-800 hover:border-indigo-500 bg-white dark:bg-slate-800/50 text-left transition-all cursor-pointer active:scale-[0.98]"
                  >
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumb} alt={pg.title} className="w-12 h-12 rounded-xl object-cover shrink-0 bg-stone-200 dark:bg-slate-700" />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-stone-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                        <Building2 className="w-5 h-5 text-slate-400" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{pg.title}</div>
                      <div className="text-[10px] text-slate-500 truncate">{pg.city}</div>
                      <div className="text-[11px] font-black text-indigo-600 dark:text-indigo-400 mt-0.5 tabular-nums">
                        {formatCurrency(getLowestRent(pg))}/mo
                      </div>
                    </div>
                    <span className="w-7 h-7 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <Plus className="w-4 h-4" />
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    ) : null;

  return (
    <div className="max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-10 py-5 sm:py-8 pb-28 md:pb-16 space-y-5 sm:space-y-6">
      {/* Compact Hero Header */}
      <section className="relative overflow-hidden rounded-[1.75rem] sm:rounded-[2rem] bg-gradient-to-br from-[#1E1B4B] via-[#0F172A] to-[#042F2E] text-white p-5 sm:p-7 shadow-xl">
        <div className="pointer-events-none absolute -top-20 -right-12 w-64 h-64 rounded-full bg-indigo-500/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-12 w-64 h-64 rounded-full bg-teal-500/20 blur-3xl" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-indigo-200 text-[10px] sm:text-[11px] font-bold">
              <GitCompareArrows className="w-3.5 h-3.5" />
              Side-by-Side Comparison
            </span>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight leading-tight">
              Compare PG Stays Clearly
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Pick up to 4 shortlisted PGs to compare true monthly cost, deposits, amenities, distances, ratings, and house rules across every screen size.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              disabled={compareIds.length >= 4}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white text-slate-900 text-xs font-extrabold shadow-sm hover:bg-stone-100 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-4 h-4 text-indigo-600" />
              {compareIds.length >= 4 ? '4/4 Full' : 'Add PG'}
            </button>
            <button
              type="button"
              onClick={() => setShowCostPanel((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                showCostPanel
                  ? 'bg-teal-500/25 border-teal-400/60 text-teal-100'
                  : 'bg-white/10 border-white/15 text-white hover:bg-white/15'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Cost Extras</span>
              {showCostPanel ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            {comparedPgs.length > 1 && (
              <label className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/15 text-xs font-bold cursor-pointer hover:bg-white/15 transition-colors">
                <input
                  type="checkbox"
                  checked={highlightDiffs}
                  onChange={(e) => setHighlightDiffs(e.target.checked)}
                  className="rounded accent-teal-400"
                />
                Diffs only
              </label>
            )}
            {comparedPgs.length > 0 && (
              <button
                type="button"
                onClick={clearCompare}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/30 text-rose-100 text-xs font-bold cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Clear</span>
              </button>
            )}
          </div>
        </div>

        {/* Mini KPI Strip */}
        <div className="relative z-10 grid grid-cols-3 gap-2.5 sm:gap-4 mt-5 pt-4 border-t border-white/10 text-left">
          <div>
            <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Shortlisted</div>
            <div className="text-base sm:text-xl font-black tabular-nums mt-0.5">{comparedPgs.length} / 4</div>
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Lowest Est.</div>
            <div className="text-base sm:text-xl font-black text-teal-300 tabular-nums mt-0.5">
              {costStats.min > 0 ? formatCurrency(costStats.min) : 'N/A'}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Monthly Extras</div>
            <div className="text-base sm:text-xl font-black text-amber-300 tabular-nums mt-0.5">
              {formatCurrency(livingExtras)}
            </div>
          </div>
        </div>
      </section>

      {/* Collapsible Total Monthly Living Cost Calculator */}
      {showCostPanel && (
        <section className="bg-white dark:bg-slate-900 rounded-3xl border border-stone-200 dark:border-slate-800 p-4 sm:p-6 shadow-sm space-y-4 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-black text-slate-900 dark:text-white">
                Total Monthly Living Cost Calculator
              </h2>
              <p className="text-[11px] text-slate-500">
                Customize monthly extras to estimate real out-of-pocket living cost for every shortlisted PG.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {COST_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setEstElectricity(p.elec);
                    setEstFood(p.food);
                    setEstLaundry(p.laundry);
                  }}
                  className="px-3 py-1 rounded-full text-[11px] font-bold border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800 hover:border-teal-500 text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <label className="p-3 rounded-2xl bg-stone-50 dark:bg-slate-800/60 border border-stone-200/80 dark:border-slate-700 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200">
                <Zap className="w-4 h-4 text-amber-500 shrink-0" />
                Electricity
              </span>
              <div className="flex items-center gap-1">
                <span className="text-slate-400 font-bold">₹</span>
                <input
                  type="number"
                  min="0"
                  value={estElectricity}
                  onChange={(e) => setEstElectricity(e.target.value)}
                  className="w-20 text-right bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-lg px-2 py-1 font-black outline-none focus:border-teal-500 tabular-nums"
                />
              </div>
            </label>

            <label className="p-3 rounded-2xl bg-stone-50 dark:bg-slate-800/60 border border-stone-200/80 dark:border-slate-700 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200">
                <Utensils className="w-4 h-4 text-rose-500 shrink-0" />
                Meals / Food
              </span>
              <div className="flex items-center gap-1">
                <span className="text-slate-400 font-bold">₹</span>
                <input
                  type="number"
                  min="0"
                  value={estFood}
                  onChange={(e) => setEstFood(e.target.value)}
                  className="w-20 text-right bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-lg px-2 py-1 font-black outline-none focus:border-teal-500 tabular-nums"
                />
              </div>
            </label>

            <label className="p-3 rounded-2xl bg-stone-50 dark:bg-slate-800/60 border border-stone-200/80 dark:border-slate-700 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200">
                <Sparkles className="w-4 h-4 text-sky-500 shrink-0" />
                Laundry / Misc
              </span>
              <div className="flex items-center gap-1">
                <span className="text-slate-400 font-bold">₹</span>
                <input
                  type="number"
                  min="0"
                  value={estLaundry}
                  onChange={(e) => setEstLaundry(e.target.value)}
                  className="w-20 text-right bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-lg px-2 py-1 font-black outline-none focus:border-teal-500 tabular-nums"
                />
              </div>
            </label>
          </div>
        </section>
      )}

      {/* Visual 4-Slot Shortlist Tray */}
      <section aria-label="Comparison slots" className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
        {[0, 1, 2, 3].map((slotIdx) => {
          const pg = comparedPgs[slotIdx];
          if (pg) {
            const thumb = pg.images?.[0]?.url;
            const isBest = pg.id === costStats.bestId;
            return (
              <div
                key={pg.id}
                className={`relative group flex items-center gap-2.5 sm:gap-3 p-2.5 sm:p-3 rounded-2xl bg-white dark:bg-slate-900 border shadow-2xs transition-all ${
                  isBest
                    ? 'border-teal-400 dark:border-teal-600 ring-1 ring-teal-500/20'
                    : 'border-stone-200 dark:border-slate-800'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleCompare(pg.id)}
                  aria-label={`Remove ${pg.title}`}
                  className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-md flex items-center justify-center hover:bg-rose-600 hover:text-white transition-colors cursor-pointer z-10"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
                {thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={thumb} alt={pg.title} className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl object-cover shrink-0 bg-stone-200 dark:bg-slate-800" />
                ) : (
                  <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-stone-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5 text-slate-400" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">{pg.title}</div>
                  <div className="text-[10px] text-slate-500 truncate">{pg.city}</div>
                  <div className="text-[11px] font-black text-teal-700 dark:text-teal-400 mt-0.5 tabular-nums">
                    {formatCurrency(getLowestRent(pg))}/mo
                  </div>
                </div>
              </div>
            );
          }

          return (
            <button
              key={`empty-${slotIdx}`}
              type="button"
              onClick={() => setPickerOpen(true)}
              className="flex items-center justify-center gap-2 p-3 sm:p-4 rounded-2xl border-2 border-dashed border-stone-200 dark:border-slate-700/80 hover:border-indigo-400 dark:hover:border-indigo-500 bg-stone-50/50 dark:bg-slate-900/40 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition-all cursor-pointer active:scale-[0.98] min-h-[68px]"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span className="text-xs font-bold">Add PG #{slotIdx + 1}</span>
            </button>
          );
        })}
      </section>

      {/* Empty State */}
      {comparedPgs.length === 0 ? (
        <section className="bg-white dark:bg-slate-900 rounded-3xl border border-stone-200 dark:border-slate-800 p-8 sm:p-14 text-center space-y-4 shadow-2xs">
          <div className="w-16 h-16 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto">
            <GitCompareArrows className="w-8 h-8" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
              Start building your comparison
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Tap the Compare button on any PG card while browsing, or choose properties right here to see costs, amenities, and ratings side by side.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-600 text-white text-xs font-bold shadow-md active:scale-95 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Pick Properties
            </button>
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-stone-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-stone-50 dark:hover:bg-slate-800"
            >
              <Building2 className="w-4 h-4" />
              Browse All PGs
            </Link>
          </div>
        </section>
      ) : (
        <>
          {/* MOBILE VIEW (< md): Clean 2-Up Card Matrix with Pair Switcher */}
          <section className="md:hidden space-y-4">
            {comparedPgs.length > 2 && (
              <div className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-stone-200 dark:border-slate-800 grid grid-cols-2 gap-2">
                <select
                  aria-label="First property"
                  value={mobilePair[0]}
                  onChange={(e) => setMobilePair([Number(e.target.value), mobilePair[1]])}
                  className="px-2.5 py-2 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-[11px] font-bold truncate"
                >
                  {comparedPgs.map((p, idx) => (
                    <option key={p.id} value={idx}>{p.title}</option>
                  ))}
                </select>
                <select
                  aria-label="Second property"
                  value={mobilePair[1]}
                  onChange={(e) => setMobilePair([mobilePair[0], Number(e.target.value)])}
                  className="px-2.5 py-2 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-[11px] font-bold truncate"
                >
                  {comparedPgs.map((p, idx) => (
                    <option key={p.id} value={idx}>{p.title}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Mobile Sticky Mini PG Headers */}
            <div className={`grid ${mobilePgs.length === 1 ? 'grid-cols-1' : 'grid-cols-2'} gap-2.5`}>
              {mobilePgs.map((pg) => {
                const thumb = pg.images?.[0]?.url;
                return (
                  <div key={pg.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-stone-200 dark:border-slate-800 overflow-hidden shadow-xs">
                    {thumb && (
                      <div className="relative h-24 bg-stone-200 dark:bg-slate-800">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={thumb} alt={pg.title} className="w-full h-full object-cover" />
                      </div>
                    )}
                    <div className="p-2.5 space-y-1">
                      <Link href={`/property/${encodeURIComponent(pg.slug)}`} className="text-xs font-black text-slate-900 dark:text-white line-clamp-1">
                        {pg.title}
                      </Link>
                      <div className="text-[10px] text-slate-500 truncate flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-primary-500 shrink-0" />
                        {pg.city}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Mobile Grouped Spec Cards */}
            {sections.map((section) => (
              <div key={section.title} className="bg-white dark:bg-slate-900 rounded-3xl border border-stone-200 dark:border-slate-800 overflow-hidden shadow-2xs">
                <div className="px-4 py-2.5 bg-stone-50 dark:bg-slate-800/70 border-b border-stone-200/80 dark:border-slate-800 text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {section.title}
                </div>
                <div className="divide-y divide-stone-100 dark:divide-slate-800">
                  {section.rows.map((row) => {
                    const vals = mobilePgs.map((p) => String(row.compareVal(p)));
                    const allSame = vals.length > 1 && vals.every((v) => v === vals[0]);
                    if (highlightDiffs && allSame) return null;
                    return (
                      <div key={row.key} className={`p-3.5 space-y-2 ${!allSame && highlightDiffs ? 'bg-indigo-50/40 dark:bg-indigo-950/20' : ''}`}>
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                          {row.label}
                        </div>
                        <div className={`grid ${mobilePgs.length === 1 ? 'grid-cols-1' : 'grid-cols-2'} gap-2.5 text-xs`}>
                          {mobilePgs.map((pg) => (
                            <div key={pg.id} className="min-w-0">
                              {row.render(pg)}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Mobile Action Row */}
            <div className={`grid ${mobilePgs.length === 1 ? 'grid-cols-1' : 'grid-cols-2'} gap-2.5`}>
              {mobilePgs.map((pg) => (
                <div key={pg.id} className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-stone-200 dark:border-slate-800 space-y-2">
                  <div className="text-[11px] font-black text-slate-900 dark:text-white truncate">{pg.title}</div>
                  <Link href={`/property/${encodeURIComponent(pg.slug)}`} className="block w-full text-center py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-bold">
                    View Details
                  </Link>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Link href="/enquiries" className="text-center py-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 text-[10px] font-bold">
                      Enquire
                    </Link>
                    <Link href="/bookings" className="text-center py-1.5 rounded-lg bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 text-[10px] font-bold">
                      Reserve
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* TABLET / LAPTOP / DESKTOP VIEW (md+): Polished Sticky Matrix */}
          <section className="hidden md:block bg-white dark:bg-slate-900 rounded-3xl border border-stone-200/90 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse table-fixed min-w-[720px]">
                <thead>
                  <tr className="border-b border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                    <th className="sticky left-0 z-20 bg-white dark:bg-slate-900 p-5 w-52 lg:w-60 align-bottom border-r border-stone-100 dark:border-slate-800">
                      <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block">
                        Comparison Matrix
                      </span>
                      <span className="text-xs font-semibold text-slate-500 block mt-1">
                        {comparedPgs.length} {comparedPgs.length === 1 ? 'property' : 'properties'}
                      </span>
                    </th>
                    {comparedPgs.map((pg) => {
                      const thumb = pg.images?.[0]?.url;
                      const isBest = pg.id === costStats.bestId;
                      return (
                        <th key={pg.id} className="p-4 lg:p-5 align-top border-r last:border-r-0 border-stone-100 dark:border-slate-800">
                          <div className="space-y-2.5">
                            <div className="relative h-32 lg:h-36 rounded-2xl overflow-hidden bg-stone-200 dark:bg-slate-800">
                              {thumb ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={thumb} alt={pg.title} className="w-full h-full object-cover" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center">
                                  <Building2 className="w-8 h-8 text-slate-400" />
                                </div>
                              )}
                              <button
                                type="button"
                                onClick={() => toggleCompare(pg.id)}
                                aria-label={`Remove ${pg.title}`}
                                className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/65 text-white hover:bg-rose-600 flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                              {isBest && (
                                <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-600 text-white text-[10px] font-black shadow-md">
                                  <Trophy className="w-3 h-3" />
                                  Best Value
                                </span>
                              )}
                            </div>

                            <div className="space-y-1">
                              <Link
                                href={`/property/${encodeURIComponent(pg.slug)}`}
                                className="text-sm font-black text-slate-900 dark:text-white hover:text-primary-600 transition-colors line-clamp-1"
                              >
                                {pg.title}
                              </Link>
                              <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1 truncate">
                                <MapPin className="w-3 h-3 text-primary-500 shrink-0" />
                                <span className="truncate">{pg.address || pg.city}, {pg.city}</span>
                              </p>
                            </div>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>

                <tbody>
                  {sections.map((section) => (
                    <React.Fragment key={section.title}>
                      <tr className="bg-stone-100/80 dark:bg-slate-800/70 border-y border-stone-200/80 dark:border-slate-800">
                        <td
                          colSpan={comparedPgs.length + 1}
                          className="sticky left-0 px-5 py-2.5 text-[10px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-300"
                        >
                          {section.title}
                        </td>
                      </tr>

                      {section.rows.map((row) => {
                        const RowIcon = row.icon;
                        const vals = comparedPgs.map((pg) => String(row.compareVal(pg)));
                        const allSame = vals.length > 1 && vals.every((v) => v === vals[0]);
                        if (highlightDiffs && allSame) return null;
                        const rowBg = row.emphasize
                          ? 'bg-teal-50/40 dark:bg-teal-950/15'
                          : highlightDiffs && !allSame
                          ? 'bg-indigo-50/40 dark:bg-indigo-950/15'
                          : 'bg-white dark:bg-slate-900';

                        return (
                          <tr key={row.key} className={`border-b border-stone-100 dark:border-slate-800/80 ${rowBg} hover:bg-stone-50/70 dark:hover:bg-slate-800/30 transition-colors`}>
                            <td className={`sticky left-0 z-10 px-5 py-3.5 border-r border-stone-100 dark:border-slate-800 ${rowBg}`}>
                              <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                                {RowIcon && <RowIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                                <span>{row.label}</span>
                              </div>
                              {row.sub && (
                                <span className="text-[10px] text-slate-400 block mt-0.5">{row.sub}</span>
                              )}
                            </td>
                            {comparedPgs.map((pg) => (
                              <td key={pg.id} className="px-4 lg:px-5 py-3.5 text-xs text-slate-800 dark:text-slate-200 border-r last:border-r-0 border-stone-100 dark:border-slate-800 align-middle">
                                {row.render(pg)}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  ))}

                  {/* Action Row */}
                  <tr className="bg-stone-50/70 dark:bg-slate-950/40">
                    <td className="sticky left-0 z-10 bg-stone-50/70 dark:bg-slate-950/40 px-5 py-5 border-r border-stone-100 dark:border-slate-800">
                      <span className="text-xs font-black text-slate-700 dark:text-slate-200">Next Step</span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">Direct owner actions</span>
                    </td>
                    {comparedPgs.map((pg) => (
                      <td key={pg.id} className="px-4 lg:px-5 py-5 border-r last:border-r-0 border-stone-100 dark:border-slate-800">
                        <div className="flex flex-col gap-2">
                          <Link
                            href={`/property/${encodeURIComponent(pg.slug)}`}
                            className="text-center py-2.5 px-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 active:scale-[0.98] transition-all shadow-xs"
                          >
                            View Property
                          </Link>
                          <div className="grid grid-cols-2 gap-2">
                            <Link
                              href="/enquiries"
                              className="inline-flex items-center justify-center gap-1 py-2 px-2 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 text-[11px] font-bold hover:bg-teal-100 dark:hover:bg-teal-900/50 transition-colors"
                            >
                              <MailQuestion className="w-3.5 h-3.5" />
                              Enquire
                            </Link>
                            <Link
                              href="/bookings"
                              className="inline-flex items-center justify-center gap-1 py-2 px-2 rounded-xl border border-primary-200 dark:border-primary-800 bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 text-[11px] font-bold hover:bg-primary-100 dark:hover:bg-primary-900/50 transition-colors"
                            >
                              <CalendarCheck className="w-3.5 h-3.5" />
                              Reserve
                            </Link>
                          </div>
                        </div>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {mounted && typeof document !== 'undefined' && pickerModal && createPortal(pickerModal, document.body)}
    </div>
  );
}
