"use client";

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  GitCompareArrows,
  X,
  Plus,
  Star,
  MapPin,
  ShieldCheck,
  Search,
  MessageCircle,
  MailQuestion,
  Trash2,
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
    food: /food|meal|mess|breakfast|tiffin/.test(text) ? 'Mentioned / Check' : 'Ask owner',
    wifi: /wifi|wi-fi|internet|broadband/.test(text) ? 'Yes' : 'Ask owner',
    ac: /\bac\b|air condition/.test(text) ? 'Available' : 'Ask owner',
    metro: /metro|station|transit/.test(text) ? 'Near metro' : 'Ask owner',
  };
}

export default function ComparePage() {
  const { compareIds, toggleCompare, clearCompare, userCoords } = usePreferences();
  const [allPgs, setAllPgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightDiffs, setHighlightDiffs] = useState(false);

  // Total monthly living cost extras
  const [estElectricity, setEstElectricity] = useState(800);
  const [estFood, setEstFood] = useState(0);
  const [estLaundry, setEstLaundry] = useState(400);

  useEffect(() => {
    let mounted = true;
    pgService
      .getAll()
      .then((list) => {
        if (mounted && Array.isArray(list)) setAllPgs(list);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const comparedPgs = useMemo(() => {
    const map = new Map(allPgs.map((p) => [p.id, p]));
    return compareIds.map((id) => map.get(id)).filter(Boolean);
  }, [allPgs, compareIds]);

  const addCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPgs
      .filter((p) => !compareIds.includes(p.id))
      .filter((p) =>
        q ? `${p.title || ''} ${p.city || ''} ${p.address || ''}`.toLowerCase().includes(q) : true
      )
      .slice(0, 8);
  }, [allPgs, compareIds, searchQuery]);

  const livingExtras = Number(estElectricity || 0) + Number(estFood || 0) + Number(estLaundry || 0);

  const lowestCost = useMemo(() => {
    if (!comparedPgs.length) return 0;
    return Math.min(
      ...comparedPgs.map(
        (pg) => getLowestRent(pg) + Number(pg.maintenanceCharges || 0) + livingExtras
      )
    );
  }, [comparedPgs, livingExtras]);

  const rows = [
    {
      key: 'lowestRent',
      label: 'Starting Rent / mo',
      render: (pg) => {
        const v = getLowestRent(pg);
        return v ? `₹${v.toLocaleString('en-IN')}` : 'On Request';
      },
      compareVal: (pg) => getLowestRent(pg),
    },
    {
      key: 'single',
      label: 'Single Sharing / mo',
      render: (pg) => (pg.priceSingle ? `₹${Number(pg.priceSingle).toLocaleString('en-IN')}` : 'N/A'),
      compareVal: (pg) => pg.priceSingle || 0,
    },
    {
      key: 'double',
      label: 'Double Sharing / mo',
      render: (pg) => (pg.priceDouble ? `₹${Number(pg.priceDouble).toLocaleString('en-IN')}` : 'N/A'),
      compareVal: (pg) => pg.priceDouble || 0,
    },
    {
      key: 'triple',
      label: 'Triple Sharing / mo',
      render: (pg) => (pg.priceTriple ? `₹${Number(pg.priceTriple).toLocaleString('en-IN')}` : 'N/A'),
      compareVal: (pg) => pg.priceTriple || 0,
    },
    {
      key: 'deposit',
      label: 'Security Deposit',
      render: (pg) => `₹${Number(pg.depositAmount || 5000).toLocaleString('en-IN')}`,
      compareVal: (pg) => Number(pg.depositAmount || 5000),
    },
    {
      key: 'maintenance',
      label: 'Maintenance / Charges',
      render: (pg) => `₹${Number(pg.maintenanceCharges || 0).toLocaleString('en-IN')}`,
      compareVal: (pg) => Number(pg.maintenanceCharges || 0),
    },
    {
      key: 'totalCost',
      label: 'Est. Total Monthly Cost',
      highlight: true,
      render: (pg) => {
        const total = getLowestRent(pg) + Number(pg.maintenanceCharges || 0) + livingExtras;
        const isBest = total === lowestCost && comparedPgs.length > 1;
        return (
          <span className={isBest ? 'text-teal-700 dark:text-teal-400 font-black' : 'font-black'}>
            ₹{total.toLocaleString('en-IN')}
            {isBest && (
              <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 text-[9px] uppercase">
                Best
              </span>
            )}
          </span>
        );
      },
      compareVal: (pg) => getLowestRent(pg) + Number(pg.maintenanceCharges || 0) + livingExtras,
    },
    {
      key: 'gender',
      label: 'Resident Policy',
      render: (pg) =>
        pg.genderType === 'MALE' ? 'Boys Only' : pg.genderType === 'FEMALE' ? 'Girls Only' : 'Co-Living / Unisex',
      compareVal: (pg) => pg.genderType || 'UNISEX',
    },
    {
      key: 'sharing',
      label: 'Primary Sharing',
      render: (pg) => pg.sharingType || 'Single / Double',
      compareVal: (pg) => pg.sharingType || '',
    },
    {
      key: 'food',
      label: 'Food Availability',
      render: (pg) => getFeatureFlags(pg).food,
      compareVal: (pg) => getFeatureFlags(pg).food,
    },
    {
      key: 'amenities',
      label: 'Wi-Fi / AC / Metro',
      render: (pg) => {
        const f = getFeatureFlags(pg);
        return `Wi-Fi: ${f.wifi} · AC: ${f.ac} · Metro: ${f.metro}`;
      },
      compareVal: (pg) => {
        const f = getFeatureFlags(pg);
        return `${f.wifi}-${f.ac}-${f.metro}`;
      },
    },
    {
      key: 'distance',
      label: 'Distance (from GPS)',
      render: (pg) => {
        if (userCoords && typeof pg.latitude === 'number' && typeof pg.longitude === 'number') {
          const d = distanceKm(userCoords.lat, userCoords.lng, pg.latitude, pg.longitude);
          return d < 1 ? `${Math.round(d * 1000)} m away` : `${d.toFixed(1)} km away`;
        }
        return pg.city || 'Enable GPS on Home';
      },
      compareVal: (pg) => pg.city || '',
    },
    {
      key: 'rating',
      label: 'Ratings & Reviews',
      render: (pg) =>
        pg.rating > 0 ? (
          <span className="inline-flex items-center gap-1 font-bold text-amber-600 dark:text-amber-400">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
            {Number(pg.rating).toFixed(1)} ({pg.reviewsCount || 0})
          </span>
        ) : (
          'No ratings yet'
        ),
      compareVal: (pg) => pg.rating || 0,
    },
    {
      key: 'status',
      label: 'Verification Status',
      render: (pg) => (
        <span className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 font-bold">
          <ShieldCheck className="w-3.5 h-3.5" />
          {pg.status === 'APPROVED' ? 'Verified Active' : pg.status}
        </span>
      ),
      compareVal: (pg) => pg.status || '',
    },
    {
      key: 'rules',
      label: 'House Rules & Notice',
      render: (pg) => pg.rules || 'Standard PG rules. 30-day notice period (confirm with host).',
      compareVal: (pg) => pg.rules || 'Standard',
    },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28 md:pb-16 space-y-6">
      {/* Banner */}
      <section className="rounded-[2rem] bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-900 text-white p-6 sm:p-8 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-indigo-200 text-[11px] font-bold">
            <GitCompareArrows className="w-3.5 h-3.5" />
            Smart Side-by-Side Matrix (Up to 4 PGs)
          </span>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">Compare PG Stays</h1>
          <p className="text-xs sm:text-sm text-slate-300">
            Shortlist up to 4 PGs to compare rent, deposits, total monthly living cost, food, amenities, distance, ratings, and house rules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-xs font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={highlightDiffs}
              onChange={(e) => setHighlightDiffs(e.target.checked)}
              className="rounded text-indigo-500"
            />
            Highlight differences
          </label>
          {comparedPgs.length > 0 && (
            <button
              type="button"
              onClick={clearCompare}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-xs font-bold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear all
            </button>
          )}
        </div>
      </section>

      {/* Living Cost Estimator */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-stone-200 dark:border-slate-800 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-black text-slate-900 dark:text-white">Total Monthly Living Cost Calculator</h2>
          <p className="text-[11px] text-slate-500">Add estimated extras to compare true monthly spend across properties.</p>
        </div>
        <div className="grid grid-cols-3 gap-3 text-xs">
          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Electricity (₹)</label>
            <input
              type="number"
              min="0"
              value={estElectricity}
              onChange={(e) => setEstElectricity(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 font-bold"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Meals / Food (₹)</label>
            <input
              type="number"
              min="0"
              value={estFood}
              onChange={(e) => setEstFood(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 font-bold"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Laundry / Misc (₹)</label>
            <input
              type="number"
              min="0"
              value={estLaundry}
              onChange={(e) => setEstLaundry(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 font-bold"
            />
          </div>
        </div>
      </div>

      {/* Add PG to Compare */}
      {compareIds.length < 4 && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-stone-200 dark:border-slate-800 p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="text-sm font-black text-slate-900 dark:text-white">
              Add Property to Compare ({compareIds.length}/4 selected)
            </h2>
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search PG by name or city..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-semibold outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {loading ? (
            <p className="text-xs text-slate-400">Loading properties...</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {addCandidates.map((pg) => (
                <button
                  key={pg.id}
                  type="button"
                  onClick={() => toggleCompare(pg.id)}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-2xl border border-stone-200 dark:border-slate-700 hover:border-indigo-500 bg-stone-50/70 dark:bg-slate-800/50 text-left transition-all cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{pg.title}</div>
                    <div className="text-[10px] text-slate-500 truncate">{pg.city} · ₹{getLowestRent(pg).toLocaleString('en-IN')}/mo</div>
                  </div>
                  <Plus className="w-4 h-4 text-indigo-600 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Comparison Matrix */}
      {comparedPgs.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-stone-200 dark:border-slate-800 p-12 text-center space-y-3">
          <GitCompareArrows className="w-10 h-10 text-indigo-400 mx-auto" />
          <h2 className="text-lg font-black text-slate-900 dark:text-white">No properties shortlisted yet</h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Click the Compare icon on any PG card across the site, or pick properties from the selector above.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-stone-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[720px]">
              <thead>
                <tr className="border-b border-stone-200 dark:border-slate-800">
                  <th className="p-4 w-48 text-xs font-extrabold uppercase tracking-wider text-slate-400 align-bottom">
                    Feature
                  </th>
                  {comparedPgs.map((pg) => (
                    <th key={pg.id} className="p-4 align-top min-w-[210px]">
                      <div className="space-y-2 relative">
                        <button
                          type="button"
                          onClick={() => toggleCompare(pg.id)}
                          aria-label={`Remove ${pg.title}`}
                          className="absolute top-1.5 right-1.5 z-10 p-1 rounded-full bg-black/60 text-white hover:bg-rose-600 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                        {pg.images?.[0]?.url && (
                          <div className="h-28 rounded-2xl overflow-hidden bg-stone-200 dark:bg-slate-800">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={pg.images[0].url} alt={pg.title} className="w-full h-full object-cover" />
                          </div>
                        )}
                        <Link
                          href={`/property/${encodeURIComponent(pg.slug)}`}
                          className="text-sm font-black text-slate-900 dark:text-white hover:text-primary-600 block leading-snug"
                        >
                          {pg.title}
                        </Link>
                        <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-primary-500 shrink-0" />
                          <span className="truncate">{pg.address}, {pg.city}</span>
                        </p>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-slate-800 text-xs">
                {rows.map((row) => {
                  const vals = comparedPgs.map((pg) => String(row.compareVal(pg)));
                  const allSame = vals.length > 1 && vals.every((v) => v === vals[0]);
                  const rowTone = highlightDiffs
                    ? allSame
                      ? 'opacity-45'
                      : 'bg-indigo-50/50 dark:bg-indigo-950/20'
                    : row.highlight
                    ? 'bg-teal-50/50 dark:bg-teal-950/20'
                    : '';

                  return (
                    <tr key={row.key} className={`transition-opacity ${rowTone}`}>
                      <td className="p-4 font-bold text-slate-500 dark:text-slate-400">
                        {row.label}
                      </td>
                      {comparedPgs.map((pg) => (
                        <td key={pg.id} className="p-4 font-semibold text-slate-800 dark:text-slate-200 align-top">
                          {row.render(pg)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
                <tr>
                  <td className="p-4 font-bold text-slate-500">Contact &amp; Action</td>
                  {comparedPgs.map((pg) => (
                    <td key={pg.id} className="p-4">
                      <div className="flex flex-col gap-2">
                        <Link
                          href={`/property/${encodeURIComponent(pg.slug)}`}
                          className="text-center py-2 px-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-bold"
                        >
                          View Details
                        </Link>
                        <div className="grid grid-cols-2 gap-1.5">
                          <Link
                            href="/enquiries"
                            className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 text-[10px] font-bold"
                          >
                            <MailQuestion className="w-3 h-3" />
                            Enquire
                          </Link>
                          <Link
                            href="/bookings"
                            className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl border border-primary-200 dark:border-primary-800 bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 text-[10px] font-bold"
                          >
                            <MessageCircle className="w-3 h-3" />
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
        </div>
      )}
    </div>
  );
}
