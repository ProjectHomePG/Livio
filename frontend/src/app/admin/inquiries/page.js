"use client";

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Mail,
  Phone,
  Loader2,
  AlertCircle,
  MessageSquare,
  Building2,
  ShieldAlert,
  MessageCircle,
  Send,
  Search,
} from 'lucide-react';
import AdminHeader from '../../../components/Admin/AdminHeader';
import inquiryService from '../../../services/inquiryService';
import authService from '../../../services/authService';

export default function AdminInquiriesPage() {
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [checked, setChecked] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let active = true;
    authService.getSessionUser().then((user) => {
      if (!active) return;
      setUserRole(user?.role || null);
      setChecked(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const isStaff = userRole === 'ROLE_ADMIN' || userRole === 'ROLE_OWNER';
  const isAdmin = userRole === 'ROLE_ADMIN';

  const loadInquiries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await inquiryService.getAll();
      setInquiries(data || []);
    } catch (err) {
      console.error('Failed to load inquiries:', err);
      setError(err.message || 'Failed to load inquiries. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isStaff) {
      loadInquiries();
    } else if (checked) {
      setLoading(false);
    }
  }, [isStaff, checked, loadInquiries]);

  const toggleStatus = async (id, newStatus) => {
    const previous = inquiries;
    setInquiries(
      inquiries.map((inq) => (inq.id === id ? { ...inq, status: newStatus } : inq))
    );
    try {
      await inquiryService.updateStatus(id, newStatus);
    } catch (err) {
      console.error('Failed to update status:', err);
      setInquiries(previous);
      setError('Failed to update status. Please try again.');
    }
  };

  const counts = useMemo(() => {
    return {
      ALL: inquiries.length,
      PENDING: inquiries.filter((i) => !i.status || i.status === 'PENDING').length,
      CONTACTED: inquiries.filter((i) => i.status === 'CONTACTED').length,
      RESOLVED: inquiries.filter((i) => i.status === 'RESOLVED').length,
    };
  }, [inquiries]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inquiries.filter((inq) => {
      const st = inq.status || 'PENDING';
      if (statusFilter !== 'ALL' && st !== statusFilter) return false;
      if (q) {
        const hay = `${inq.name || ''} ${inq.email || ''} ${inq.phone || ''} ${inq.message || ''} ${inq.pg?.title || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [inquiries, statusFilter, searchQuery]);

  const getStatusBadge = (status) => {
    switch (status) {
      case 'RESOLVED':
        return 'bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300';
      case 'CONTACTED':
        return 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300';
      default:
        return 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300';
    }
  };

  return (
    <div className="space-y-6 pb-24 md:pb-2">
      <AdminHeader
        title={isAdmin ? 'Customer Inquiries' : 'My Property Leads'}
        subtitle={
          isAdmin
            ? 'Manage booking leads, listing requests, and Contact Us messages.'
            : 'Respond directly to seekers who enquired about your PG listings.'
        }
      />

      {!isStaff && checked && (
        <div className="max-w-md mx-auto text-center py-16 space-y-4">
          <div className="w-16 h-16 bg-rose-50 dark:bg-rose-950/20 text-rose-600 rounded-full flex items-center justify-center mx-auto">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-200">Host or Admin access required</h2>
          <p className="text-xs text-slate-400">
            Sign in with a Host or Admin account to view enquiries.
          </p>
        </div>
      )}

      {isStaff && (
        <>
          {/* Mini Stats Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Total Leads', value: counts.ALL, tone: 'text-slate-900 dark:text-white' },
              { label: 'Pending', value: counts.PENDING, tone: 'text-amber-600 dark:text-amber-400' },
              { label: 'Contacted', value: counts.CONTACTED, tone: 'text-sky-600 dark:text-sky-400' },
              { label: 'Resolved', value: counts.RESOLVED, tone: 'text-teal-600 dark:text-teal-400' },
            ].map((s) => (
              <div key={s.label} className="p-4 rounded-2xl bg-stone-50 dark:bg-slate-900 border border-stone-200/80 dark:border-slate-800">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">{s.label}</span>
                <span className={`text-2xl font-black mt-0.5 block tabular-nums ${s.tone}`}>{s.value}</span>
              </div>
            ))}
          </div>

          {/* Search & Status Tabs */}
          <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, phone, property, or message..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-900 border border-stone-200 dark:border-slate-700 text-xs font-semibold outline-none focus:border-primary-500"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
              {['ALL', 'PENDING', 'CONTACTED', 'RESOLVED'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                    statusFilter === st
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-stone-200 dark:border-slate-700'
                  }`}
                >
                  {st === 'ALL' ? `All (${counts.ALL})` : `${st[0] + st.slice(1).toLowerCase()} (${counts[st]})`}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {isStaff && error && (
        <div className="bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/30 p-4 rounded-2xl flex items-center justify-between text-xs font-semibold text-rose-600 dark:text-rose-400">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            {error}
          </span>
          <button onClick={loadInquiries} className="underline underline-offset-2 cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {isStaff && (loading ? (
        <div className="flex items-center justify-center py-16 text-slate-400 text-xs font-semibold">
          <Loader2 className="w-5 h-5 mr-2 animate-spin text-primary-500" />
          Loading inquiries...
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <MessageSquare className="w-10 h-10 mx-auto mb-3 text-slate-300 dark:text-slate-600" />
          <p className="text-xs font-semibold">
            {searchQuery || statusFilter !== 'ALL' ? 'No inquiries match your filters.' : 'No inquiries yet. They will appear here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((inq) => {
            const formattedDate = new Date(inq.createdAt).toLocaleDateString('en-IN', {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div
                key={inq.id}
                className="bg-white dark:bg-slate-900 rounded-3xl border border-stone-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-2xs space-y-4 hover:border-stone-300 dark:hover:border-slate-700 transition-all"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] text-slate-400 block">{formattedDate}</span>
                    <h4 className="font-extrabold text-sm text-slate-900 dark:text-slate-100 mt-1">
                      {inq.name}
                    </h4>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full mt-1 inline-flex items-center gap-1 ${
                        inq.pg
                          ? 'text-primary-700 bg-primary-50 dark:bg-primary-950/30 dark:text-primary-300'
                          : 'text-stone-600 bg-stone-100 dark:text-slate-300 dark:bg-slate-800'
                      }`}
                    >
                      {inq.pg ? (
                        <>
                          <Building2 className="w-3 h-3" />
                          {inq.pg.title}
                        </>
                      ) : inq.message?.startsWith('[LIST_PG_REQUEST]') ? (
                        <>
                          <Building2 className="w-3 h-3" />
                          New PG Listing Request
                        </>
                      ) : (
                        <>
                          <MessageSquare className="w-3 h-3" />
                          Contact Us message
                        </>
                      )}
                    </span>
                  </div>

                  <div className="flex items-center space-x-2">
                    <span className={`text-[10px] font-extrabold uppercase px-3 py-1 rounded-full ${getStatusBadge(inq.status)}`}>
                      {inq.status || 'PENDING'}
                    </span>

                    <select
                      value={inq.status || 'PENDING'}
                      onChange={(e) => toggleStatus(inq.id, e.target.value)}
                      className="text-[10px] font-bold border border-stone-200 dark:border-slate-700 rounded-lg p-1.5 bg-white dark:bg-slate-800 outline-none cursor-pointer"
                    >
                      <option value="PENDING">Pending</option>
                      <option value="CONTACTED">Contacted</option>
                      <option value="RESOLVED">Resolved</option>
                    </select>
                  </div>
                </div>

                <div className="bg-stone-50 dark:bg-slate-800/60 rounded-2xl p-4 text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-pre-line border border-stone-100 dark:border-slate-800">
                  {inq.message}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
                    <a href={`mailto:${encodeURIComponent(String(inq.email || '').trim()).replace(/%40/g, '@')}`} className="flex items-center text-slate-600 dark:text-slate-300 hover:text-primary-600 transition-colors">
                      <Mail className="w-4 h-4 mr-1.5 text-primary-500" />
                      {inq.email}
                    </a>
                    {inq.phone && (
                      <a href={`tel:${String(inq.phone).replace(/[^0-9+\-() ]/g, '')}`} className="flex items-center text-slate-600 dark:text-slate-300 hover:text-primary-600 transition-colors">
                        <Phone className="w-4 h-4 mr-1.5 text-teal-500" />
                        {inq.phone}
                      </a>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {inq.phone && (
                      <a
                        href={`https://wa.me/${inq.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                          `Hi ${inq.name}, thank you for your inquiry about ${inq.pg?.title || 'our PG'} on Livio. When would you like to visit?`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-xs font-bold hover:bg-teal-100 dark:hover:bg-teal-900/50 transition-colors shadow-2xs"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </a>
                    )}

                    <a
                      href={`mailto:${encodeURIComponent(String(inq.email || '').trim()).replace(/%40/g, '@')}?subject=${encodeURIComponent(
                        `Regarding your inquiry for ${inq.pg?.title || 'Livio PG Stay'}`
                      )}&body=${encodeURIComponent(
                        `Hi ${inq.name},\n\nThank you for reaching out regarding ${inq.pg?.title || 'our accommodation'}.\n\nWe would be happy to share details on room availability, monthly rent, and schedule a visit.\n\nBest regards,\nLivio Team`
                      )}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 transition-opacity shadow-2xs"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Reply Email</span>
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
