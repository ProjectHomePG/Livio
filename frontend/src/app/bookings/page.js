"use client";

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CalendarCheck,
  Calendar,
  CreditCard,
  ShieldCheck,
  FileText,
  Receipt,
  Bell,
  Clock,
  RotateCcw,
  Plus,
  X,
  CheckCircle2,
  Loader2,
  Printer,
  Building2,
  AlertCircle,
  Search,
} from 'lucide-react';
import pgService from '@/services/pgService';
import authService from '@/services/authService';
import { usePreferences } from '@/context/PreferencesContext';

const STORAGE_KEY = 'livio_bookings_v1';

const DURATION_PRESETS = [
  { id: '1m', label: '1 Month', months: 1 },
  { id: '3m', label: '3 Months', months: 3 },
  { id: '6m', label: '6 Months', months: 6 },
  { id: '12m', label: '12 Months', months: 12 },
  { id: 'flex', label: 'Flexible', months: 0 },
];

const PAYMENT_METHODS = [
  { id: 'upi', label: 'UPI (GPay / PhonePe / Paytm)' },
  { id: 'card', label: 'Credit / Debit Card' },
  { id: 'netbanking', label: 'Net Banking' },
];

function addMonths(dateStr, months) {
  if (!dateStr || !months) return '';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  d.setMonth(d.getMonth() + months);
  return d.toISOString().split('T')[0];
}

function formatDate(dateStr) {
  if (!dateStr) return 'Flexible';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function getRentForSharing(pg, sharing) {
  if (!pg) return 0;
  if (sharing === 'SINGLE') return Number(pg.priceSingle || pg.price || 10000);
  if (sharing === 'TRIPLE') return Number(pg.priceTriple || pg.priceDouble || pg.price || 7500);
  return Number(pg.priceDouble || pg.price || 9000);
}

function generateBookingRef() {
  return `LIV-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

function nowIso() {
  return new Date().toISOString();
}

function loadSavedBookings() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function BookingsPage() {
  const { searchParams } = usePreferences();
  const [pgs, setPgs] = useState([]);
  const [loadingPgs, setLoadingPgs] = useState(true);
  const [user, setUser] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [activeTab, setActiveTab] = useState('ALL'); // ALL | ACTIVE | UPCOMING | COMPLETED | CANCELLED
  const [showNewForm, setShowNewForm] = useState(false);

  // Reservation form state
  const todayIso = new Date().toISOString().split('T')[0];
  const [pgQuery, setPgQuery] = useState('');
  const [selectedPgId, setSelectedPgId] = useState('');
  const [sharingType, setSharingType] = useState('DOUBLE');
  const [durationId, setDurationId] = useState('6m');
  const [moveIn, setMoveIn] = useState(searchParams?.checkIn || todayIso);
  const [moveOut, setMoveOut] = useState(searchParams?.checkOut || addMonths(todayIso, 6));
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [rentReminder, setRentReminder] = useState(true);
  const [tenantName, setTenantName] = useState('');
  const [tenantPhone, setTenantPhone] = useState('');
  const [tenantEmail, setTenantEmail] = useState('');
  const [notice, setNotice] = useState(null);

  // Modals
  const [agreementBooking, setAgreementBooking] = useState(null);
  const [receiptBooking, setReceiptBooking] = useState(null);
  const [extendTarget, setExtendTarget] = useState(null);
  const [extendMonths, setExtendMonths] = useState(3);

  useEffect(() => {
    setBookings(loadSavedBookings());
    const u = authService.getCurrentUser();
    if (u) {
      setUser(u);
      setTenantName(u.name || '');
      setTenantPhone(u.phone || '');
      setTenantEmail(u.email || '');
    }
    let mounted = true;
    pgService
      .getAll()
      .then((list) => {
        if (!mounted) return;
        setPgs(Array.isArray(list) ? list : []);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoadingPgs(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const persistBookings = (next) => {
    setBookings(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const selectedPg = useMemo(
    () => pgs.find((p) => String(p.id) === String(selectedPgId)) || null,
    [pgs, selectedPgId]
  );

  const matchingPgs = useMemo(() => {
    const q = pgQuery.trim().toLowerCase();
    const list = q
      ? pgs.filter((p) => `${p.title || ''} ${p.city || ''} ${p.address || ''}`.toLowerCase().includes(q))
      : pgs;
    return list.slice(0, 30);
  }, [pgs, pgQuery]);

  const monthlyRent = getRentForSharing(selectedPg, sharingType);
  const securityDeposit = selectedPg ? Number(selectedPg.depositAmount || 5000) : 0;
  const maintenanceFee = selectedPg ? Number(selectedPg.maintenanceCharges || 0) : 0;
  const initialTotal = monthlyRent + securityDeposit + maintenanceFee;

  const handleSelectDuration = (preset) => {
    setDurationId(preset.id);
    if (preset.months > 0 && moveIn) {
      setMoveOut(addMonths(moveIn, preset.months));
    } else if (preset.months === 0) {
      setMoveOut('');
    }
  };

  const handleMoveInChange = (val) => {
    setMoveIn(val);
    const preset = DURATION_PRESETS.find((d) => d.id === durationId);
    if (preset && preset.months > 0 && val) {
      setMoveOut(addMonths(val, preset.months));
    }
  };

  const handleCreateBooking = (e) => {
    e.preventDefault();
    if (!selectedPg) {
      setNotice({ type: 'error', text: 'Please select a PG property first.' });
      return;
    }

    const refId = generateBookingRef();
    const createdAt = nowIso();
    const nextDue = addMonths(moveIn, 1) || todayIso;
    const isFuture = moveIn > todayIso;

    const record = {
      id: refId,
      pgId: selectedPg.id,
      pgTitle: selectedPg.title,
      pgSlug: selectedPg.slug,
      pgCity: selectedPg.city,
      pgAddress: selectedPg.address,
      pgImage: selectedPg.images?.[0]?.url || '',
      sharingType,
      durationId,
      durationLabel: DURATION_PRESETS.find((d) => d.id === durationId)?.label || 'Flexible',
      moveIn,
      moveOut,
      monthlyRent,
      securityDeposit,
      maintenanceFee,
      amountPaid: initialTotal,
      paymentMethod,
      paymentStatus: 'DEMO_PAID',
      depositStatus: 'HELD_REFUNDABLE',
      status: isFuture ? 'UPCOMING' : 'ACTIVE',
      rentReminder,
      nextRentDue: nextDue,
      tenantName: tenantName.trim() || user?.name || 'Guest Resident',
      tenantPhone: tenantPhone.trim() || user?.phone || '',
      tenantEmail: tenantEmail.trim() || user?.email || '',
      createdAt,
      payments: [
        {
          id: `RCPT-${refId}-01`,
          date: createdAt,
          label: 'First month rent + security deposit',
          amount: initialTotal,
          method: paymentMethod.toUpperCase(),
          status: 'DEMO RECEIPT',
        },
      ],
    };

    const next = [record, ...bookings];
    persistBookings(next);
    setShowNewForm(false);
    setReceiptBooking(record);
    setNotice({
      type: 'success',
      text: `Reservation ${refId} saved! Payment is in preview mode (no real money charged).`,
    });
  };

  const handleToggleReminder = (id) => {
    const next = bookings.map((b) =>
      b.id === id ? { ...b, rentReminder: !b.rentReminder } : b
    );
    persistBookings(next);
  };

  const handleConfirmExtend = () => {
    if (!extendTarget) return;
    const next = bookings.map((b) => {
      if (b.id !== extendTarget.id) return b;
      const baseDate = b.moveOut || b.moveIn || todayIso;
      const newMoveOut = addMonths(baseDate, extendMonths);
      return {
        ...b,
        moveOut: newMoveOut,
        durationLabel: `Extended (+${extendMonths} mo)`,
      };
    });
    persistBookings(next);
    setNotice({ type: 'success', text: `Stay ${extendTarget.id} extended by ${extendMonths} months.` });
    setExtendTarget(null);
  };

  const handleCancelBooking = (b) => {
    const refundAmount = Math.round(b.securityDeposit + b.monthlyRent * 0.8);
    if (!window.confirm(`Cancel reservation ${b.id}? Estimated refundable amount: ₹${refundAmount.toLocaleString('en-IN')}.`)) {
      return;
    }
    const next = bookings.map((item) =>
      item.id === b.id
        ? {
            ...item,
            status: 'CANCELLED',
            depositStatus: 'REFUND_INITIATED',
            refundAmount,
            cancelledAt: new Date().toISOString(),
          }
        : item
    );
    persistBookings(next);
    setNotice({
      type: 'success',
      text: `Reservation ${b.id} cancelled. Refund preview of ₹${refundAmount.toLocaleString('en-IN')} recorded.`,
    });
  };

  const counts = useMemo(() => ({
    ALL: bookings.length,
    ACTIVE: bookings.filter((b) => b.status === 'ACTIVE').length,
    UPCOMING: bookings.filter((b) => b.status === 'UPCOMING').length,
    COMPLETED: bookings.filter((b) => b.status === 'COMPLETED').length,
    CANCELLED: bookings.filter((b) => b.status === 'CANCELLED').length,
  }), [bookings]);

  const totalDepositsHeld = useMemo(
    () =>
      bookings
        .filter((b) => b.depositStatus === 'HELD_REFUNDABLE')
        .reduce((acc, b) => acc + Number(b.securityDeposit || 0), 0),
    [bookings]
  );

  const visibleBookings = useMemo(() => {
    if (activeTab === 'ALL') return bookings;
    return bookings.filter((b) => b.status === activeTab);
  }, [bookings, activeTab]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28 md:pb-16 space-y-6">
      {/* Header Banner */}
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-slate-900 via-[#111827] to-[#4C0519]/90 text-white p-6 sm:p-8 shadow-xl">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-rose-200 text-[11px] font-bold">
              <CalendarCheck className="w-3.5 h-3.5" />
              Livio Stay Reservations
            </span>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">Bookings &amp; Stay Management</h1>
            <p className="text-xs sm:text-sm text-slate-300">
              Reserve PG rooms, pick flexible durations, view digital rental agreements, track security deposits, download receipts, manage rent reminders, and extend or cancel stays.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewForm((v) => !v)}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-primary-500 to-rose-600 hover:from-primary-600 hover:to-rose-700 text-white font-bold text-xs shadow-lg shadow-primary-500/30 active:scale-95 transition-all cursor-pointer shrink-0"
          >
            {showNewForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showNewForm ? 'Close Form' : 'New Reservation'}</span>
          </button>
        </div>

        {/* Summary KPIs */}
        <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-white/10">
          <div>
            <div className="text-xl sm:text-2xl font-black tabular-nums">{counts.ALL}</div>
            <div className="text-[11px] text-slate-300">Total Reservations</div>
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black text-teal-300 tabular-nums">{counts.ACTIVE}</div>
            <div className="text-[11px] text-slate-300">Active Stays</div>
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black text-amber-300 tabular-nums">
              ₹{totalDepositsHeld.toLocaleString('en-IN')}
            </div>
            <div className="text-[11px] text-slate-300">Deposits Held</div>
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black text-sky-300 tabular-nums">
              {bookings.filter((b) => b.rentReminder && b.status !== 'CANCELLED').length}
            </div>
            <div className="text-[11px] text-slate-300">Rent Reminders On</div>
          </div>
        </div>
      </section>

      {/* Preview Mode Disclaimer */}
      <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <span>
          <strong>Preview / Sandbox Mode:</strong> Reservations, payments, receipts, agreements, and refund calculations are saved locally in your browser so you can test the full workflow safely. Live online payments activate once a payment gateway (Razorpay or Stripe) and bookings database table are connected.
        </span>
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 animate-fade-in ${
            notice.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/30 dark:border-rose-900 dark:text-rose-300'
              : 'bg-teal-50 border-teal-200 text-teal-800 dark:bg-teal-950/30 dark:border-teal-800 dark:text-teal-300'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice.text}</span>
        </div>
      )}

      {/* New Reservation Form */}
      {showNewForm && (
        <form
          onSubmit={handleCreateBooking}
          className="bg-white dark:bg-slate-900 rounded-3xl border border-stone-200 dark:border-slate-800 p-5 sm:p-8 shadow-sm space-y-6 animate-fade-in"
        >
          <div>
            <h2 className="text-lg font-black text-slate-900 dark:text-white">Reserve a PG Room</h2>
            <p className="text-xs text-slate-500">Pick a stay, duration, sharing option, and payment preference.</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-4">
              {/* PG Picker */}
              <div className="space-y-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  1. Search &amp; Select Property *
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={pgQuery}
                    onChange={(e) => setPgQuery(e.target.value)}
                    placeholder="Filter PG by name, city, or locality..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-semibold outline-none focus:border-primary-500"
                  />
                </div>
                <select
                  required
                  value={selectedPgId}
                  onChange={(e) => setSelectedPgId(e.target.value)}
                  className="w-full px-3.5 py-3 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs sm:text-sm font-semibold outline-none focus:border-primary-500 cursor-pointer"
                >
                  <option value="">{loadingPgs ? 'Loading properties...' : 'Select a PG property...'}</option>
                  {matchingPgs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.city}) from ₹{Number(p.priceTriple || p.priceDouble || p.price || 0).toLocaleString('en-IN')}/mo
                    </option>
                  ))}
                </select>
              </div>

              {/* Room Sharing */}
              <div className="space-y-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  2. Room Sharing Type
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'SINGLE', label: 'Single Room' },
                    { id: 'DOUBLE', label: 'Double Sharing' },
                    { id: 'TRIPLE', label: 'Triple Sharing' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSharingType(opt.id)}
                      className={`p-3 rounded-2xl border text-center text-xs font-bold transition-all cursor-pointer ${
                        sharingType === opt.id
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                          : 'bg-stone-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-stone-200 dark:border-slate-700'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Flexible Duration */}
              <div className="space-y-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  3. Flexible Stay Duration
                </label>
                <div className="flex flex-wrap gap-2">
                  {DURATION_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectDuration(preset)}
                      className={`px-3.5 py-2 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                        durationId === preset.id
                          ? 'bg-teal-600 border-teal-600 text-white'
                          : 'bg-white dark:bg-slate-800 border-stone-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dates */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Move-in Date *
                  </label>
                  <input
                    type="date"
                    required
                    min={todayIso}
                    value={moveIn}
                    onChange={(e) => handleMoveInChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-semibold outline-none focus:border-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Move-out Date
                  </label>
                  <input
                    type="date"
                    min={moveIn || todayIso}
                    value={moveOut}
                    onChange={(e) => {
                      setMoveOut(e.target.value);
                      if (e.target.value) setDurationId('flex');
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-semibold outline-none focus:border-primary-500"
                  />
                </div>
              </div>

              {/* Resident Contact */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={tenantName}
                  onChange={(e) => setTenantName(e.target.value)}
                  placeholder="Resident Name *"
                  className="px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-semibold outline-none focus:border-primary-500"
                />
                <input
                  type="tel"
                  required
                  value={tenantPhone}
                  onChange={(e) => setTenantPhone(e.target.value)}
                  placeholder="Phone Number *"
                  className="px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-semibold outline-none focus:border-primary-500"
                />
                <input
                  type="email"
                  required
                  value={tenantEmail}
                  onChange={(e) => setTenantEmail(e.target.value)}
                  placeholder="Email Address *"
                  className="px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-semibold outline-none focus:border-primary-500"
                />
              </div>

              {/* Payment Method */}
              <div className="space-y-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  4. Online Payment Method (Preview)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {PAYMENT_METHODS.map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setPaymentMethod(pm.id)}
                      className={`p-3 rounded-xl border text-left text-[11px] font-bold transition-all cursor-pointer flex items-center gap-2 ${
                        paymentMethod === pm.id
                          ? 'border-primary-500 bg-primary-50 dark:bg-primary-950/30 text-primary-700 dark:text-primary-300'
                          : 'border-stone-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <CreditCard className="w-3.5 h-3.5 shrink-0" />
                      <span>{pm.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rentReminder}
                  onChange={(e) => setRentReminder(e.target.checked)}
                  className="rounded border-stone-300 text-teal-600 focus:ring-teal-500"
                />
                Enable monthly rent payment reminders
              </label>
            </div>

            {/* Cost Summary */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl bg-stone-50 dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700 p-5 space-y-4 sticky top-24">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Booking Cost Breakdown
                </h3>
                {selectedPg ? (
                  <div className="space-y-3 text-xs">
                    <div className="font-bold text-sm text-slate-900 dark:text-white">
                      {selectedPg.title}
                    </div>
                    <div className="flex justify-between text-slate-600 dark:text-slate-300">
                      <span>Monthly Rent ({sharingType})</span>
                      <span className="font-bold">₹{monthlyRent.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between text-slate-600 dark:text-slate-300">
                      <span>Refundable Security Deposit</span>
                      <span className="font-bold">₹{securityDeposit.toLocaleString('en-IN')}</span>
                    </div>
                    {maintenanceFee > 0 && (
                      <div className="flex justify-between text-slate-600 dark:text-slate-300">
                        <span>Maintenance</span>
                        <span className="font-bold">₹{maintenanceFee.toLocaleString('en-IN')}</span>
                      </div>
                    )}
                    <div className="pt-3 border-t border-stone-200 dark:border-slate-700 flex justify-between text-sm font-black text-slate-900 dark:text-white">
                      <span>Initial Payable (Preview)</span>
                      <span className="text-primary-600 dark:text-primary-400">₹{initialTotal.toLocaleString('en-IN')}</span>
                    </div>
                    <button
                      type="submit"
                      className="w-full mt-2 py-3.5 rounded-xl bg-gradient-to-r from-primary-600 to-rose-500 hover:from-primary-700 hover:to-rose-600 text-white font-bold text-xs shadow-lg shadow-primary-500/20 active:scale-[0.98] transition-all cursor-pointer"
                    >
                      Confirm Reservation &amp; Generate Receipt
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Select a PG property to calculate rent, deposit, and initial payable amount.</p>
                )}
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {['ALL', 'ACTIVE', 'UPCOMING', 'COMPLETED', 'CANCELLED'].map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`shrink-0 px-4 py-2 rounded-full text-xs font-bold border transition-all cursor-pointer ${
              activeTab === tab
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-stone-200 dark:border-slate-700'
            }`}
          >
            {tab[0] + tab.slice(1).toLowerCase()} ({counts[tab]})
          </button>
        ))}
      </div>

      {/* Bookings List */}
      {visibleBookings.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-stone-200 dark:border-slate-800 p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-primary-50 dark:bg-primary-950/40 text-primary-600 flex items-center justify-center mx-auto">
            <CalendarCheck className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-black text-slate-900 dark:text-white">No bookings yet</h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Create a room reservation to unlock digital rental agreements, deposit tracking, payment receipts, rent reminders, and stay extension controls.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setShowNewForm(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Create Reservation
            </button>
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-stone-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              <Building2 className="w-4 h-4" />
              Browse PGs
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleBookings.map((b) => (
            <article
              key={b.id}
              className="bg-white dark:bg-slate-900 rounded-3xl border border-stone-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-2xs space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="flex items-start gap-4">
                  {b.pgImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={b.pgImage} alt={b.pgTitle} className="w-16 h-16 rounded-2xl object-cover shrink-0 bg-stone-200" />
                  ) : (
                    <div className="w-16 h-16 rounded-2xl bg-stone-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                      <Building2 className="w-6 h-6 text-slate-400" />
                    </div>
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-stone-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {b.id}
                      </span>
                      <span className={`text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full ${
                        b.status === 'ACTIVE'
                          ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300'
                          : b.status === 'UPCOMING'
                          ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300'
                          : b.status === 'CANCELLED'
                          ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                          : 'bg-stone-100 text-stone-600'
                      }`}>
                        {b.status}
                      </span>
                    </div>
                    <Link
                      href={b.pgSlug ? `/property/${encodeURIComponent(b.pgSlug)}` : '#'}
                      className="text-base font-black text-slate-900 dark:text-white hover:text-primary-600 block mt-1"
                    >
                      {b.pgTitle}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {b.pgCity} · {b.sharingType} Sharing · {b.durationLabel}
                    </p>
                  </div>
                </div>

                <div className="sm:text-right">
                  <div className="text-lg font-black text-slate-900 dark:text-white tabular-nums">
                    ₹{Number(b.monthlyRent).toLocaleString('en-IN')}<span className="text-[11px] font-medium text-slate-400">/mo</span>
                  </div>
                  <div className="text-[11px] font-semibold text-teal-700 dark:text-teal-400 flex sm:justify-end items-center gap-1 mt-0.5">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Deposit: ₹{Number(b.securityDeposit).toLocaleString('en-IN')} ({b.depositStatus.replace(/_/g, ' ')})
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-stone-50 dark:bg-slate-800/60 p-3.5 rounded-2xl">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Move-in</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1 mt-0.5">
                    <Calendar className="w-3 h-3 text-primary-500" />
                    {formatDate(b.moveIn)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Move-out</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100 mt-0.5 block">
                    {formatDate(b.moveOut)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Next Rent Due</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100 mt-0.5 block">
                    {b.status === 'CANCELLED' ? 'Stopped' : formatDate(b.nextRentDue)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Payment</span>
                  <span className="font-bold text-amber-700 dark:text-amber-300 mt-0.5 block">
                    {b.paymentMethod.toUpperCase()} (Preview)
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setReceiptBooking(b)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-stone-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Receipt className="w-3.5 h-3.5 text-primary-500" />
                  Payment Receipt
                </button>
                <button
                  type="button"
                  onClick={() => setAgreementBooking(b)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-stone-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-indigo-500" />
                  Rental Agreement
                </button>
                {b.status !== 'CANCELLED' && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleToggleReminder(b.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                        b.rentReminder
                          ? 'bg-teal-50 border-teal-200 text-teal-700 dark:bg-teal-950/40 dark:border-teal-800 dark:text-teal-300'
                          : 'border-stone-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Bell className="w-3.5 h-3.5" />
                      {b.rentReminder ? 'Reminder On' : 'Enable Reminder'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setExtendTarget(b); setExtendMonths(3); }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-stone-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Clock className="w-3.5 h-3.5 text-sky-500" />
                      Extend Stay
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCancelBooking(b)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900/50 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer ml-auto"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Cancel &amp; Refund
                    </button>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Rental Agreement Modal */}
      {agreementBooking && (
        <div className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setAgreementBooking(null)}>
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-2xl w-full max-h-[88dvh] overflow-y-auto p-6 sm:p-8 space-y-4 border border-stone-200 dark:border-slate-700 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-stone-200 dark:border-slate-800 pb-3">
              <h3 className="text-lg font-black text-slate-900 dark:text-white">Digital Rental Agreement (Draft)</h3>
              <button type="button" onClick={() => setAgreementBooking(null)} className="p-2 rounded-full hover:bg-stone-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 space-y-3 leading-relaxed">
              <p><strong>Reference:</strong> {agreementBooking.id}</p>
              <p><strong>Property:</strong> {agreementBooking.pgTitle}, {agreementBooking.pgAddress}, {agreementBooking.pgCity}</p>
              <p><strong>Resident:</strong> {agreementBooking.tenantName} ({agreementBooking.tenantEmail} / {agreementBooking.tenantPhone})</p>
              <p><strong>Term:</strong> {formatDate(agreementBooking.moveIn)} to {formatDate(agreementBooking.moveOut)} ({agreementBooking.sharingType} Sharing)</p>
              <p><strong>Monthly Rent:</strong> ₹{Number(agreementBooking.monthlyRent).toLocaleString('en-IN')} payable on the 1st week of each cycle.</p>
              <p><strong>Security Deposit:</strong> ₹{Number(agreementBooking.securityDeposit).toLocaleString('en-IN')} (refundable within 15 days of checkout subject to 30-day notice and room inspection).</p>
              <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 p-3 rounded-xl">
                This is a digital preview draft generated by Livio. Both resident and property owner must verify ID proofs and sign the final stamped agreement where required by state law.
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-stone-200 dark:border-slate-800">
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold cursor-pointer">
                <Printer className="w-3.5 h-3.5" />
                Print / Save PDF
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Receipt Modal */}
      {receiptBooking && (
        <div className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setReceiptBooking(null)}>
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-4 border border-stone-200 dark:border-slate-700 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-stone-200 dark:border-slate-800 pb-3">
              <h3 className="text-lg font-black text-slate-900 dark:text-white">Payment Receipt</h3>
              <button type="button" onClick={() => setReceiptBooking(null)} className="p-2 rounded-full hover:bg-stone-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between"><span className="text-slate-500">Booking ID</span><span className="font-bold">{receiptBooking.id}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Property</span><span className="font-bold">{receiptBooking.pgTitle}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Resident</span><span className="font-bold">{receiptBooking.tenantName}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Method</span><span className="font-bold">{receiptBooking.paymentMethod.toUpperCase()}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Monthly Rent</span><span className="font-bold">₹{Number(receiptBooking.monthlyRent).toLocaleString('en-IN')}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Security Deposit</span><span className="font-bold">₹{Number(receiptBooking.securityDeposit).toLocaleString('en-IN')}</span></div>
              <div className="flex justify-between pt-3 border-t border-stone-200 dark:border-slate-800 text-sm font-black">
                <span>Total (Preview)</span>
                <span className="text-teal-700 dark:text-teal-400">₹{Number(receiptBooking.amountPaid).toLocaleString('en-IN')}</span>
              </div>
              <p className="text-[11px] text-slate-400 pt-2">Status: Simulated preview receipt. No real payment was captured.</p>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-stone-200 dark:border-slate-800">
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold cursor-pointer">
                <Printer className="w-3.5 h-3.5" />
                Print Receipt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Extend Stay Modal */}
      {extendTarget && (
        <div className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setExtendTarget(null)}>
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-sm w-full p-6 space-y-4 border border-stone-200 dark:border-slate-700 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-black text-slate-900 dark:text-white">Extend Stay Duration</h3>
            <p className="text-xs text-slate-500">Add months to reservation <strong>{extendTarget.id}</strong> ({extendTarget.pgTitle}).</p>
            <div className="grid grid-cols-3 gap-2">
              {[1, 3, 6].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setExtendMonths(m)}
                  className={`py-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                    extendMonths === m ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900' : 'border-stone-200 dark:border-slate-700'
                  }`}
                >
                  +{m} Month{m > 1 ? 's' : ''}
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setExtendTarget(null)} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 cursor-pointer">Cancel</button>
              <button type="button" onClick={handleConfirmExtend} className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer">Confirm Extension</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
