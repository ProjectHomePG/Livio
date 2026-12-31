"use client";

import React, { useEffect, useState } from 'react';
import { Send, CheckCircle2, ShieldAlert, Calendar, Clock } from 'lucide-react';
import pgService from '../../services/pgService';
import authService from '../../services/authService';
import { usePreferences } from '@/context/PreferencesContext';
import { trackLeadSubmission } from '@/lib/analytics';

const DURATION_TEXT = {
  '1m': '1 Month',
  '3m': '3 Months',
  '6m': '6 Months',
  '12m': '12+ Months',
  flex: 'Flexible',
};

const TIME_TEXT = {
  morning: 'Morning (9 AM–12 PM)',
  afternoon: 'Afternoon (12–4 PM)',
  evening: 'Evening (4–8 PM)',
  flexible: 'Flexible Time',
};

export default function ContactOwner({ pgId, pgTitle, city }) {
  const { searchParams } = usePreferences();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [moveIn, setMoveIn] = useState(searchParams?.checkIn || '');
  const [visitTime, setVisitTime] = useState(searchParams?.visitTime || 'evening');
  const [message, setMessage] = useState('Hi, I am interested in this PG and would like to schedule a visit.');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const user = authService.getCurrentUser();
    if (user) {
      setName((prev) => prev || user.name || '');
      setEmail((prev) => prev || user.email || '');
      setPhone((prev) => prev || user.phone || '');
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const meta = [
      moveIn ? `Preferred Move-in: ${moveIn}` : null,
      searchParams?.duration ? `Duration: ${DURATION_TEXT[searchParams.duration] || searchParams.duration}` : null,
      visitTime ? `Visit Slot: ${TIME_TEXT[visitTime] || visitTime}` : null,
    ]
      .filter(Boolean)
      .join(' | ');
    const fullMessage = meta ? `[${meta}]\n${message}` : message;

    try {
      await pgService.submitInquiry({
        pgId,
        name,
        email,
        phone,
        message: fullMessage,
      });
      trackLeadSubmission({ pgId, pgTitle, city, source: 'property_inquiry' });
      setSuccess(true);
    } catch (err) {
      console.error("Failed to submit inquiry:", err);
      setError(err.message || 'Could not send inquiry. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-800 rounded-3xl border border-stone-200 dark:border-slate-700 p-6 shadow-sm space-y-5">
      {success ? (
        <div className="bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 p-5 rounded-2xl text-center space-y-3 animate-fade-in">
          <CheckCircle2 className="w-8 h-8 text-teal-600 dark:text-teal-400 mx-auto" />
          <div>
            <h3 className="text-xs font-extrabold text-teal-900 dark:text-teal-300 uppercase tracking-wider">Inquiry Submitted!</h3>
            <p className="text-[11px] text-teal-700 dark:text-teal-400 mt-1">The host has been notified and will contact you shortly.</p>
          </div>
          <button
            type="button"
            onClick={() => setSuccess(false)}
            className="text-[11px] font-bold text-teal-800 dark:text-teal-300 underline cursor-pointer"
          >
            Send another inquiry
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <h2 className="text-xs font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Book a Visit / Ask Questions
          </h2>

          {error && (
            <div className="bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/30 p-3 rounded-xl flex items-center gap-2 text-xs text-rose-600 dark:text-rose-400 font-semibold">
              <ShieldAlert className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your Full Name"
            className="w-full bg-stone-50 dark:bg-slate-900 text-xs font-semibold p-3 rounded-xl border border-stone-200 dark:border-slate-700 outline-none focus:border-primary-500 transition-colors"
            required
          />

          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Your Email Address"
            className="w-full bg-stone-50 dark:bg-slate-900 text-xs font-semibold p-3 rounded-xl border border-stone-200 dark:border-slate-700 outline-none focus:border-primary-500 transition-colors"
            required
          />

          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Your Mobile Number"
            className="w-full bg-stone-50 dark:bg-slate-900 text-xs font-semibold p-3 rounded-xl border border-stone-200 dark:border-slate-700 outline-none focus:border-primary-500 transition-colors"
            required
          />

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1 mb-1">
                <Calendar className="w-3 h-3 text-primary-500" />
                Move-in
              </label>
              <input
                type="date"
                value={moveIn}
                onChange={(e) => setMoveIn(e.target.value)}
                className="w-full bg-stone-50 dark:bg-slate-900 text-[11px] font-semibold p-2.5 rounded-xl border border-stone-200 dark:border-slate-700 outline-none focus:border-primary-500"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1 mb-1">
                <Clock className="w-3 h-3 text-teal-500" />
                Visit Time
              </label>
              <select
                value={visitTime}
                onChange={(e) => setVisitTime(e.target.value)}
                className="w-full bg-stone-50 dark:bg-slate-900 text-[11px] font-semibold p-2.5 rounded-xl border border-stone-200 dark:border-slate-700 outline-none focus:border-primary-500 cursor-pointer"
              >
                <option value="morning">Morning (9–12)</option>
                <option value="afternoon">Afternoon (12–4)</option>
                <option value="evening">Evening (4–8)</option>
                <option value="flexible">Flexible</option>
              </select>
            </div>
          </div>

          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Custom message..."
            rows={3}
            className="w-full bg-stone-50 dark:bg-slate-900 text-xs font-semibold p-3 rounded-xl border border-stone-200 dark:border-slate-700 outline-none resize-none focus:border-primary-500 transition-colors"
            required
          />

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-primary-600 to-rose-500 hover:from-primary-700 hover:to-rose-600 text-white font-bold text-xs flex items-center justify-center shadow-lg shadow-primary-500/20 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
          >
            {submitting ? (
              <span>Sending...</span>
            ) : (
              <>
                <Send className="w-3.5 h-3.5 mr-2" />
                Contact Owner
              </>
            )}
          </button>
        </form>
      )}
    </div>
  );
}
