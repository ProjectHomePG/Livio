"use client";

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  MailQuestion,
  Calendar,
  Clock,
  Phone,
  MessageCircle,
  Send,
  Bell,
  CheckCircle2,
  X,
  RotateCcw,
  Camera,
  IndianRupee,
  DoorOpen,
  Search,
  AlertCircle,
  Building2,
} from 'lucide-react';
import pgService from '@/services/pgService';
import authService from '@/services/authService';
import { usePreferences } from '@/context/PreferencesContext';

const HISTORY_KEY = 'livio_enquiries_history_v1';

const REQUEST_TYPES = [
  { id: 'availability', label: 'Check room availability', icon: DoorOpen },
  { id: 'rent', label: 'Request rent details', icon: IndianRupee },
  { id: 'visit', label: 'Schedule a property visit', icon: Calendar },
  { id: 'photos', label: 'Request additional photos', icon: Camera },
];

const VISIT_SLOTS = [
  'Morning (9 AM to 12 PM)',
  'Afternoon (12 PM to 4 PM)',
  'Evening (4 PM to 8 PM)',
  'Flexible',
];

const DURATIONS = ['1 Month', '3 Months', '6 Months', '12+ Months', 'Flexible'];

function loadHistory() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function EnquiriesPage() {
  const { searchParams } = usePreferences();
  const [pgs, setPgs] = useState([]);
  const [history, setHistory] = useState([]);
  const [pgQuery, setPgQuery] = useState('');
  const [selectedPgId, setSelectedPgId] = useState('');
  const [requestType, setRequestType] = useState('availability');
  const [moveIn, setMoveIn] = useState(searchParams?.checkIn || '');
  const [duration, setDuration] = useState('6 Months');
  const [visitDate, setVisitDate] = useState('');
  const [visitSlot, setVisitSlot] = useState(VISIT_SLOTS[2]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [notice, setNotice] = useState(null);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [newVisitDate, setNewVisitDate] = useState('');
  const [newVisitSlot, setNewVisitSlot] = useState(VISIT_SLOTS[2]);

  useEffect(() => {
    setHistory(loadHistory());
    const user = authService.getCurrentUser();
    if (user) {
      setName(user.name || '');
      setEmail(user.email || '');
      setPhone(user.phone || '');
    }
    let mounted = true;
    pgService.getAll().then((list) => {
      if (mounted && Array.isArray(list)) setPgs(list);
    }).catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const persistHistory = (next) => {
    setHistory(next);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setNotice(null);

    const reqLabel = REQUEST_TYPES.find((r) => r.id === requestType)?.label || 'General Enquiry';
    const meta = [
      `Type: ${reqLabel}`,
      moveIn ? `Move-in: ${moveIn}` : null,
      duration ? `Duration: ${duration}` : null,
      requestType === 'visit' && visitDate ? `Visit: ${visitDate} (${visitSlot})` : null,
    ].filter(Boolean).join(' | ');

    const finalMessage = `[${meta}]\n${message.trim() || `Hi, I would like to ${reqLabel.toLowerCase()}.`}`;

    try {
      await pgService.submitInquiry({
        pgId: selectedPg ? selectedPg.id : null,
        name,
        email,
        phone,
        message: finalMessage,
      });

      const entry = {
        id: `ENQ-${Date.now().toString(36).toUpperCase().slice(-6)}`,
        pgId: selectedPg?.id || null,
        pgTitle: selectedPg?.title || 'General Livio Enquiry',
        pgSlug: selectedPg?.slug || null,
        pgCity: selectedPg?.city || '',
        pgPhone: selectedPg?.phone || '',
        requestType,
        requestLabel: reqLabel,
        moveIn,
        duration,
        visitDate: requestType === 'visit' ? visitDate : '',
        visitSlot: requestType === 'visit' ? visitSlot : '',
        message: message.trim() || `Hi, I would like to ${reqLabel.toLowerCase()}.`,
        status: requestType === 'visit' && visitDate ? 'VISIT_SCHEDULED' : 'PENDING',
        createdAt: new Date().toISOString(),
        ownerReply: null,
      };
      persistHistory([entry, ...history]);
      setMessage('');
      setNotice({
        type: 'success',
        text: 'Enquiry sent to the property owner and saved to your history!',
      });
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Could not submit enquiry. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelEnquiry = (id) => {
    const next = history.map((item) =>
      item.id === id ? { ...item, status: 'CANCELLED' } : item
    );
    persistHistory(next);
    setNotice({ type: 'success', text: `Enquiry / visit ${id} marked as cancelled.` });
  };

  const handleSaveReschedule = () => {
    if (!rescheduleTarget || !newVisitDate) return;
    const next = history.map((item) =>
      item.id === rescheduleTarget.id
        ? { ...item, visitDate: newVisitDate, visitSlot: newVisitSlot, status: 'RESCHEDULED' }
        : item
    );
    persistHistory(next);
    setNotice({ type: 'success', text: `Visit rescheduled to ${newVisitDate} (${newVisitSlot}).` });
    setRescheduleTarget(null);
  };

  const filteredHistory = useMemo(() => {
    if (statusFilter === 'ALL') return history;
    return history.filter((h) => h.status === statusFilter);
  }, [history, statusFilter]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28 md:pb-16 space-y-6">
      {/* Banner */}
      <section className="rounded-[2rem] bg-gradient-to-br from-[#042F2E] via-slate-900 to-slate-900 text-white p-6 sm:p-8 shadow-xl space-y-3">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-teal-200 text-[11px] font-bold">
          <MailQuestion className="w-3.5 h-3.5" />
          Direct Owner Connect
        </span>
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight">Enquiries &amp; Property Visits</h1>
        <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
          Check room availability, request rent sheets or extra photos, schedule or reschedule visits, submit your preferred move-in date and duration, and track every enquiry in one place.
        </p>
        <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-semibold text-teal-200">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10">
            <Bell className="w-3 h-3" />
            Owner response notifications enabled locally
          </span>
        </div>
      </section>

      {notice && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 animate-fade-in ${
            notice.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/30 dark:border-rose-900 dark:text-rose-300'
              : 'bg-teal-50 border-teal-200 text-teal-800 dark:bg-teal-950/30 dark:border-teal-800 dark:text-teal-300'
          }`}
        >
          {notice.type === 'error' ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{notice.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* New Enquiry Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-3xl border border-stone-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-4 lg:sticky lg:top-24"
        >
          <h2 className="text-base font-black text-slate-900 dark:text-white">Submit an Enquiry</h2>

          {/* Request Type Selector */}
          <div className="grid grid-cols-2 gap-2">
            {REQUEST_TYPES.map((rt) => {
              const Icon = rt.icon;
              const active = requestType === rt.id;
              return (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() => setRequestType(rt.id)}
                  className={`p-2.5 rounded-2xl border text-left text-[11px] font-bold transition-all cursor-pointer flex items-center gap-2 ${
                    active
                      ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-500 text-teal-800 dark:text-teal-200'
                      : 'border-stone-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="leading-tight">{rt.label}</span>
                </button>
              );
            })}
          </div>

          {/* Property Select */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Choose Property (optional)
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={pgQuery}
                onChange={(e) => setPgQuery(e.target.value)}
                placeholder="Search PG name or city..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-semibold outline-none focus:border-teal-500"
              />
            </div>
            <select
              value={selectedPgId}
              onChange={(e) => setSelectedPgId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-semibold outline-none focus:border-teal-500 cursor-pointer"
            >
              <option value="">General enquiry across Livio</option>
              {matchingPgs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({p.city})
                </option>
              ))}
            </select>
          </div>

          {/* Move-in & Duration */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Move-in Date
              </label>
              <input
                type="date"
                value={moveIn}
                onChange={(e) => setMoveIn(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-semibold outline-none focus:border-teal-500"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Stay Duration
              </label>
              <select
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-semibold outline-none focus:border-teal-500 cursor-pointer"
              >
                {DURATIONS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
          </div>

          {requestType === 'visit' && (
            <div className="grid grid-cols-2 gap-2.5 animate-fade-in">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Visit Date *
                </label>
                <input
                  type="date"
                  required
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-semibold outline-none focus:border-teal-500"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Time Slot
                </label>
                <select
                  value={visitSlot}
                  onChange={(e) => setVisitSlot(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-semibold outline-none focus:border-teal-500 cursor-pointer"
                >
                  {VISIT_SLOTS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your Name *"
              className="px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-semibold outline-none focus:border-teal-500"
            />
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Mobile Number *"
              className="px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-semibold outline-none focus:border-teal-500"
            />
          </div>

          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Your Email *"
            className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-semibold outline-none focus:border-teal-500"
          />

          <textarea
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Questions about food, deposit, AC rooms, or visit timing..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-semibold outline-none resize-none focus:border-teal-500"
          />

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-teal-600/20 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
          >
            <Send className="w-3.5 h-3.5" />
            {submitting ? 'Sending Enquiry...' : 'Send Enquiry to Owner'}
          </button>
        </form>

        {/* Enquiry History & Status Tracker */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-black text-slate-900 dark:text-white">
              Enquiry &amp; Visit History ({history.length})
            </h2>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {['ALL', 'PENDING', 'VISIT_SCHEDULED', 'RESCHEDULED', 'CANCELLED'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-bold border cursor-pointer ${
                    statusFilter === st
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900'
                      : 'bg-white dark:bg-slate-900 border-stone-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {st.replace(/_/g, ' ')}
                </button>
              ))}
            </div>
          </div>

          {filteredHistory.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-stone-200 dark:border-slate-800 p-12 text-center space-y-3">
              <Building2 className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No enquiries in this view yet</p>
              <p className="text-xs text-slate-400">Send an availability check, rent request, or visit booking using the form.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredHistory.map((item) => (
                <article
                  key={item.id}
                  className="bg-white dark:bg-slate-900 rounded-3xl border border-stone-200/80 dark:border-slate-800 p-5 space-y-3 shadow-2xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-stone-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {item.id}
                        </span>
                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300">
                          {item.requestLabel}
                        </span>
                        <span className={`text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full ${
                          item.status === 'CANCELLED'
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                            : item.status === 'VISIT_SCHEDULED' || item.status === 'RESCHEDULED'
                            ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                        }`}>
                          {item.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <h3 className="text-sm font-black text-slate-900 dark:text-white mt-1.5">
                        {item.pgSlug ? (
                          <Link href={`/property/${encodeURIComponent(item.pgSlug)}`} className="hover:text-primary-600">
                            {item.pgTitle}
                          </Link>
                        ) : (
                          item.pgTitle
                        )}
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Sent {new Date(item.createdAt).toLocaleString('en-IN')}
                        {item.moveIn ? ` · Move-in: ${item.moveIn}` : ''}
                        {item.duration ? ` · ${item.duration}` : ''}
                      </p>
                    </div>
                  </div>

                  {item.visitDate && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/30 text-sky-800 dark:text-sky-300 text-xs font-bold">
                      <Clock className="w-3.5 h-3.5" />
                      Visit: {item.visitDate} ({item.visitSlot})
                    </div>
                  )}

                  <p className="text-xs text-slate-700 dark:text-slate-300 bg-stone-50 dark:bg-slate-800/60 p-3 rounded-2xl">
                    {item.message}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {item.pgPhone && (
                      <>
                        <a
                          href={`tel:${String(item.pgPhone).replace(/[^0-9+\-() ]/g, '')}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
                        >
                          <Phone className="w-3.5 h-3.5 text-teal-500" />
                          Call Owner
                        </a>
                        <a
                          href={`https://wa.me/${String(item.pgPhone).replace(/[^0-9]/g, '')}?text=${encodeURIComponent(`Hi, I enquired about ${item.pgTitle} on Livio (${item.id}).`)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-xs font-bold"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          WhatsApp
                        </a>
                      </>
                    )}

                    {item.status !== 'CANCELLED' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setRescheduleTarget(item);
                            setNewVisitDate(item.visitDate || '');
                            setNewVisitSlot(item.visitSlot || VISIT_SLOTS[2]);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          <Calendar className="w-3.5 h-3.5 text-sky-500" />
                          Reschedule Visit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCancelEnquiry(item.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/50 text-xs font-bold text-rose-600 dark:text-rose-400 cursor-pointer ml-auto"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Cancel
                        </button>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setRescheduleTarget(null)}>
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-sm w-full p-6 space-y-4 border border-stone-200 dark:border-slate-700 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white">Reschedule Visit</h3>
              <button type="button" onClick={() => setRescheduleTarget(null)} className="p-1.5 rounded-full hover:bg-stone-100 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="date"
              required
              value={newVisitDate}
              onChange={(e) => setNewVisitDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-semibold"
            />
            <select
              value={newVisitSlot}
              onChange={(e) => setNewVisitSlot(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-semibold"
            >
              {VISIT_SLOTS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRescheduleTarget(null)} className="px-4 py-2 text-xs font-bold text-slate-500 cursor-pointer">Cancel</button>
              <button type="button" onClick={handleSaveReschedule} className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer">Save New Slot</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
