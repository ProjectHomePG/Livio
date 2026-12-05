"use client";

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Wifi,
  Utensils,
  Snowflake,
  Shield,
  Car,
  Dumbbell,
  Sparkles,
  Tv,
  Coffee,
  SlidersHorizontal,
} from 'lucide-react';
import { usePreferences } from '@/context/PreferencesContext';

const AMENITY_OPTIONS = [
  { id: 'wifi', label: 'High-speed WiFi', icon: Wifi },
  { id: 'food', label: 'Meals Included', icon: Utensils },
  { id: 'ac', label: 'Air Conditioning', icon: Snowflake },
  { id: 'washroom', label: 'Attached Bath', icon: Shield },
  { id: 'parking', label: 'Free Parking', icon: Car },
  { id: 'gym', label: 'Gym & Fitness', icon: Dumbbell },
  { id: 'housekeeping', label: 'Daily Cleaning', icon: Sparkles },
  { id: 'tv', label: 'Smart TV & OTT', icon: Tv },
  { id: 'fridge', label: 'Fridge & Pantry', icon: Coffee },
];

const PRICE_PRESETS = [
  { label: 'Under ₹8k', min: '', max: '8000' },
  { label: '₹8k – ₹12k', min: '8000', max: '12000' },
  { label: '₹12k – ₹18k', min: '12000', max: '18000' },
  { label: '₹18k+', min: '18000', max: '' },
];

export default function FilterModal({ isOpen, onClose, onApplyFilters, totalCount = 0 }) {
  const { searchParams, setSearchParams } = usePreferences();
  const [mounted, setMounted] = useState(false);

  const [placeType, setPlaceType] = useState(searchParams.placeType || 'ALL');
  const [minPrice, setMinPrice] = useState(searchParams.minPrice || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.maxPrice || '');
  const [gender, setGender] = useState(searchParams.gender || 'ALL');
  const [selectedAmenities, setSelectedAmenities] = useState(searchParams.amenities || []);
  const [instantBook, setInstantBook] = useState(Boolean(searchParams.instantBook));
  const [verifiedHost, setVerifiedHost] = useState(Boolean(searchParams.verifiedHost));

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setPlaceType(searchParams.placeType || 'ALL');
    setMinPrice(searchParams.minPrice || '');
    setMaxPrice(searchParams.maxPrice || '');
    setGender(searchParams.gender || 'ALL');
    setSelectedAmenities(Array.isArray(searchParams.amenities) ? searchParams.amenities : []);
    setInstantBook(Boolean(searchParams.instantBook));
    setVerifiedHost(Boolean(searchParams.verifiedHost));
  }, [isOpen, searchParams]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !mounted) return null;

  const activeCount = [
    placeType !== 'ALL',
    Boolean(minPrice),
    Boolean(maxPrice),
    gender !== 'ALL',
    selectedAmenities.length > 0,
    instantBook,
    verifiedHost,
  ].filter(Boolean).length;

  const handleToggleAmenity = (id) => {
    setSelectedAmenities((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleClearAll = () => {
    setPlaceType('ALL');
    setMinPrice('');
    setMaxPrice('');
    setGender('ALL');
    setSelectedAmenities([]);
    setInstantBook(false);
    setVerifiedHost(false);
  };

  const handleApply = () => {
    const filters = {
      placeType,
      minPrice,
      maxPrice,
      gender,
      amenities: selectedAmenities,
      instantBook,
      verifiedHost,
    };
    onApplyFilters?.(filters);
    setSearchParams((prev) => ({
      ...prev,
      ...filters,
    }));
    onClose();
  };

  const modalUi = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-2.5 sm:p-5 bg-black/60 backdrop-blur-xs animate-in fade-in"
      onClick={onClose}
    >
      {/* Wide, No-Scroll Desktop Modal Card */}
      <div
        className="w-full max-w-4xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] animate-in zoom-in-95 border border-slate-200 dark:border-slate-800"
        role="dialog"
        aria-modal="true"
        aria-labelledby="filter-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-7 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-primary-50 dark:bg-primary-950/40 text-primary-600 dark:text-primary-400 flex items-center justify-center">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <h2 id="filter-modal-title" className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white leading-tight">
                Filter Stays
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Refine by sharing type, budget, resident policy &amp; amenities
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activeCount > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-primary-50 dark:bg-primary-950/40 text-primary-600 dark:text-primary-300 text-[11px] font-bold">
                {activeCount} active
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
              aria-label="Close filters"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 2-Column Body (fits cleanly on desktop without scrolling, scrolls gracefully on mobile) */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 no-scrollbar">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-6">
            {/* Left Column: Type, Price, Gender */}
            <div className="md:col-span-6 space-y-5">
              {/* 1. Room / Sharing Type */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Room Sharing Type
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-2 gap-2">
                  {[
                    { id: 'ALL', label: 'Any type', desc: 'All sharing' },
                    { id: 'SINGLE', label: 'Single Room', desc: 'Private stay' },
                    { id: 'DOUBLE', label: 'Double Sharing', desc: '2-bed room' },
                    { id: 'TRIPLE', label: 'Triple Sharing', desc: '3-bed budget' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPlaceType(opt.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        placeType === opt.id
                          ? 'border-slate-900 dark:border-white bg-slate-900/5 dark:bg-white/10 ring-1 ring-slate-900 dark:ring-white'
                          : 'border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500'
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-white">{opt.label}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">{opt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Monthly Rent Range */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Monthly Rent (₹)
                  </h3>
                  <span className="text-[11px] text-slate-400">Per bed</span>
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80">
                    <label htmlFor="filter-min-price" className="block text-[10px] uppercase font-bold text-slate-400">
                      Minimum
                    </label>
                    <div className="flex items-center text-sm font-bold text-slate-900 dark:text-white">
                      <span className="mr-1 text-slate-400">₹</span>
                      <input
                        id="filter-min-price"
                        type="number"
                        value={minPrice}
                        onChange={(e) => setMinPrice(e.target.value)}
                        placeholder="5,000"
                        className="w-full bg-transparent outline-none font-bold text-xs sm:text-sm"
                      />
                    </div>
                  </div>

                  <span className="text-slate-300 font-bold">–</span>

                  <div className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80">
                    <label htmlFor="filter-max-price" className="block text-[10px] uppercase font-bold text-slate-400">
                      Maximum
                    </label>
                    <div className="flex items-center text-sm font-bold text-slate-900 dark:text-white">
                      <span className="mr-1 text-slate-400">₹</span>
                      <input
                        id="filter-max-price"
                        type="number"
                        value={maxPrice}
                        onChange={(e) => setMaxPrice(e.target.value)}
                        placeholder="30,000+"
                        className="w-full bg-transparent outline-none font-bold text-xs sm:text-sm"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {PRICE_PRESETS.map((preset) => {
                    const isActive = minPrice === preset.min && maxPrice === preset.max;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setMinPrice(preset.min);
                          setMaxPrice(preset.max);
                        }}
                        className={`text-[11px] font-semibold px-3 py-1 rounded-full border transition-all cursor-pointer ${
                          isActive
                            ? 'border-slate-900 dark:border-white bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                            : 'border-slate-200 dark:border-slate-700 hover:border-slate-500 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Resident Policy */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Resident Policy
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'ALL', label: 'All Residents' },
                    { id: 'MALE', label: 'Boys PG (Male)' },
                    { id: 'FEMALE', label: 'Girls PG (Female)' },
                    { id: 'UNISEX', label: 'Co-Living / Unisex' },
                  ].map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setGender(g.id)}
                      className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                        gender === g.id
                          ? 'border-slate-900 dark:border-white bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column: Amenities & Stay Preferences */}
            <div className="md:col-span-6 space-y-5 md:border-l md:border-slate-100 md:dark:border-slate-800 md:pl-6">
              {/* 4. Amenities */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Amenities
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {AMENITY_OPTIONS.map((am) => {
                    const IconComp = am.icon;
                    const active = selectedAmenities.includes(am.id);
                    return (
                      <button
                        key={am.id}
                        type="button"
                        onClick={() => handleToggleAmenity(am.id)}
                        className={`flex flex-col items-start gap-1.5 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'border-primary-500 bg-primary-50 dark:bg-primary-950/30 text-primary-700 dark:text-primary-200 ring-1 ring-primary-500/30'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                        }`}
                      >
                        <IconComp className={`w-4 h-4 flex-shrink-0 ${active ? 'text-primary-600 dark:text-primary-400' : 'text-slate-400'}`} />
                        <span className="text-[11px] font-semibold leading-tight">{am.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5. Stay Preferences */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Stay Preferences
                </h3>
                <div className="space-y-2">
                  <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40">
                    <div className="pr-3">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">Instant Booking</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Book directly without waiting for host approval
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInstantBook(!instantBook)}
                      role="switch"
                      aria-checked={instantBook}
                      className={`relative inline-flex h-5 w-10 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                        instantBook ? 'bg-slate-900 dark:bg-primary-500' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ${
                          instantBook ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40">
                    <div className="pr-3">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">Verified Host</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Audited PG managers &amp; verified properties
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setVerifiedHost(!verifiedHost)}
                      role="switch"
                      aria-checked={verifiedHost}
                      className={`relative inline-flex h-5 w-10 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                        verifiedHost ? 'bg-slate-900 dark:bg-primary-500' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ${
                          verifiedHost ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 sm:px-7 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900 flex-shrink-0">
          <button
            type="button"
            onClick={handleClearAll}
            className="text-xs font-bold text-slate-700 dark:text-slate-300 underline hover:text-black dark:hover:text-white cursor-pointer"
          >
            Clear all filters
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-primary-600 to-rose-500 hover:from-primary-700 hover:to-rose-600 text-white font-bold text-xs sm:text-sm shadow-md shadow-primary-500/20 active:scale-95 transition-all cursor-pointer"
          >
            Show {totalCount > 0 ? `${totalCount}+ stays` : 'results'}
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalUi, document.body);
}
