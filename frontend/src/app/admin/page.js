"use client";

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Edit3,
  Trash2,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  Download,
  Copy,
  Check,
  ExternalLink,
} from 'lucide-react';
import pgService from '../../services/pgService';
import authService from '../../services/authService';
import inquiryService from '../../services/inquiryService';
import AdminHeader from '../../components/Admin/AdminHeader';
import DashboardCard from '../../components/Admin/DashboardCard';

function getStatusPill(status) {
  switch (status) {
    case 'APPROVED':
      return 'bg-teal-50 text-teal-700 border border-teal-200/70 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800/50';
    case 'PENDING_VERIFICATION':
      return 'bg-amber-50 text-amber-800 border border-amber-200/70 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/50';
    case 'DRAFT':
      return 'bg-stone-100 text-stone-600 border border-stone-200 dark:bg-slate-700 dark:text-slate-300 dark:border-slate-600';
    default:
      return 'bg-rose-50 text-rose-700 border border-rose-200/70 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/50';
  }
}

function escapeCsvCell(value) {
  const s = String(value ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [pgs, setPgs] = useState([]);
  const [inquiriesCount, setInquiriesCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState(null);
  const [initialized, setInitialized] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [cityFilter, setCityFilter] = useState('ALL');
  const [updatingId, setUpdatingId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [visibleLimit, setVisibleLimit] = useState(50);
  const [actionError, setActionError] = useState(null);

  useEffect(() => {
    let active = true;
    authService.getSessionUser().then((user) => {
      if (!active) return;
      if (!user) {
        router.replace('/login?next=/admin');
        return;
      }
      if (user.role !== 'ROLE_ADMIN' && user.role !== 'ROLE_OWNER') {
        router.replace('/account');
        return;
      }
      setUserRole(user.role);
      setInitialized(true);
    });
    return () => {
      active = false;
    };
  }, [router]);

  const loadData = useCallback(async () => {
    if (!initialized) return;
    setActionError(null);
    try {
      const [listingData, inquiryData] = await Promise.all([
        userRole === 'ROLE_ADMIN' ? pgService.getAllForAdmin() : pgService.getMyPGs(),
        inquiryService.getAll().catch(() => []),
      ]);
      setPgs(listingData || []);
      setInquiriesCount((inquiryData || []).length);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
      setActionError('Could not load dashboard data. Please refresh.');
    } finally {
      setLoading(false);
    }
  }, [initialized, userRole]);

  useEffect(() => {
    if (initialized) {
      loadData();
    }
  }, [initialized, loadData]);

  const handleStatusChange = async (id, nextStatus) => {
    setUpdatingId(id);
    setActionError(null);
    try {
      await pgService.updateStatus(id, nextStatus);
      setPgs((prev) => prev.map((p) => (p.id === id ? { ...p, status: nextStatus } : p)));
    } catch (err) {
      setActionError(err.message || 'Could not update listing status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this listing?')) return;
    try {
      if (userRole === 'ROLE_ADMIN') {
        await pgService.delete(id);
      } else {
        await pgService.deleteMyPG(id);
      }
      setPgs((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      console.error('Failed to delete PG:', err);
      setActionError('Failed to delete listing. Please try again.');
    }
  };

  const handleCopyLink = async (pg) => {
    try {
      const url = `${window.location.origin}/property/${encodeURIComponent(pg.slug)}`;
      await navigator.clipboard.writeText(url);
      setCopiedId(pg.id);
      setTimeout(() => setCopiedId((cur) => (cur === pg.id ? null : cur)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const isAdmin = userRole === 'ROLE_ADMIN';

  const cities = useMemo(() => {
    const set = new Set();
    pgs.forEach((p) => {
      if (p.city) set.add(p.city);
    });
    return Array.from(set).sort();
  }, [pgs]);

  const pendingCount = useMemo(
    () => pgs.filter((p) => p.status === 'PENDING_VERIFICATION').length,
    [pgs]
  );

  const approvedCount = useMemo(
    () => pgs.filter((p) => p.status === 'APPROVED').length,
    [pgs]
  );

  const visiblePgs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return pgs.filter((p) => {
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (cityFilter !== 'ALL' && p.city !== cityFilter) return false;
      if (q) {
        const hay = `${p.title || ''} ${p.city || ''} ${p.state || ''} ${p.address || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [pgs, statusFilter, cityFilter, searchQuery]);

  const displayedPgs = visiblePgs.slice(0, visibleLimit);

  const handleExportCsv = () => {
    const header = ['ID', 'Title', 'City', 'State', 'Gender', 'Sharing', 'Rent', 'Status', 'Rating', 'Slug'];
    const rows = visiblePgs.map((p) => [
      p.id,
      p.title,
      p.city,
      p.state,
      p.genderType || '',
      p.sharingType || '',
      p.price || 0,
      p.status || '',
      p.rating ?? '',
      p.slug || '',
    ]);
    const csv = [header, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `livio-listings-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const ratedPgs = pgs.filter((p) => typeof p.rating === 'number' && p.rating > 0);
  const avgRatingDisplay =
    ratedPgs.length > 0
      ? `${(ratedPgs.reduce((acc, p) => acc + p.rating, 0) / ratedPgs.length).toFixed(1)} ★`
      : 'N/A';

  if (!initialized) {
    return (
      <div className="min-h-[360px] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-24 md:pb-2">
      <AdminHeader
        title={isAdmin ? 'Admin Dashboard' : 'Host Studio'}
        subtitle={
          isAdmin
            ? 'Verify listings, track leads, export inventory, and monitor ratings.'
            : 'Manage your PG stays, track incoming leads, and grow occupancy.'
        }
        action={
          <Link
            href="/admin/add-pg"
            className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-gradient-to-r from-primary-600 to-rose-500 hover:from-primary-700 hover:to-rose-600 text-white font-bold text-xs shadow-md shadow-primary-500/20 active:scale-95 transition-all cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5 mr-1.5" />
            Add PG Stay
          </Link>
        }
      />

      {/* Analytics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <DashboardCard
          title={isAdmin ? 'Total Properties' : 'My Properties'}
          value={pgs.length.toLocaleString('en-IN')}
          icon="Home"
          trend={`${approvedCount.toLocaleString('en-IN')} live`}
          color="text-sky-600 bg-sky-50 dark:bg-sky-950/40 dark:text-sky-400"
        />
        <DashboardCard
          title={isAdmin ? 'Inbox Inquiries' : 'Property Leads'}
          value={inquiriesCount.toLocaleString('en-IN')}
          icon="MessageSquare"
          color="text-teal-600 bg-teal-50 dark:bg-teal-950/40 dark:text-teal-400"
        />
        <DashboardCard
          title="Pending Review"
          value={pendingCount.toLocaleString('en-IN')}
          icon="Clock"
          color={pendingCount > 0 ? 'text-amber-600 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-400' : 'text-stone-400 bg-stone-100 dark:bg-slate-800'}
        />
        <DashboardCard
          title="Average Rating"
          value={avgRatingDisplay}
          icon="Star"
          color="text-amber-500 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-400"
        />
      </div>

      {pendingCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 text-xs text-amber-800 dark:text-amber-200 animate-fade-in">
          <span className="flex items-center gap-2 font-bold">
            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
            {pendingCount} listing{pendingCount !== 1 ? 's' : ''}{' '}
            {isAdmin ? 'awaiting your verification.' : 'pending admin review before going live.'}
          </span>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setStatusFilter('PENDING_VERIFICATION')}
              className="font-extrabold underline underline-offset-2 cursor-pointer"
            >
              Review now
            </button>
          )}
        </div>
      )}

      {actionError && (
        <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-xs font-bold text-rose-700 dark:text-rose-300">
          {actionError}
        </div>
      )}

      {/* Search, City & Status Controls */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setVisibleLimit(50); }}
              placeholder="Search listings by name, city, or locality..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-900 border border-stone-200 dark:border-slate-700 text-xs font-semibold outline-none focus:border-primary-500 transition-colors"
            />
          </div>

          <select
            aria-label="Filter by city"
            value={cityFilter}
            onChange={(e) => { setCityFilter(e.target.value); setVisibleLimit(50); }}
            className="px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-900 border border-stone-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 outline-none cursor-pointer"
          >
            <option value="ALL">All Cities ({cities.length})</option>
            {cities.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={visiblePgs.length === 0}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-stone-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-teal-600" />
            Export CSV
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {[
            { id: 'ALL', label: `All (${pgs.length})` },
            { id: 'PENDING_VERIFICATION', label: `Pending (${pendingCount})` },
            { id: 'APPROVED', label: `Approved (${approvedCount})` },
            { id: 'REJECTED', label: 'Rejected' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => { setStatusFilter(tab.id); setVisibleLimit(50); }}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer active:scale-95 ${
                statusFilter === tab.id
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-xs'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-stone-200 dark:border-slate-700 hover:border-slate-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Listings Table (Desktop) & Cards (Mobile) */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-stone-200/80 dark:border-slate-800 overflow-hidden shadow-2xs">
        {loading ? (
          <div className="p-12 text-center text-xs font-semibold text-slate-400 animate-pulse">
            <Loader2 className="w-5 h-5 mx-auto mb-2 animate-spin text-primary-500" />
            Fetching stays...
          </div>
        ) : visiblePgs.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-xs text-slate-500">
              {statusFilter !== 'ALL' || searchQuery || cityFilter !== 'ALL'
                ? 'No listings match your current filters.'
                : isAdmin
                ? 'No PG stays found in the system.'
                : 'No PG stays listed under your host profile yet.'}
            </p>
            <Link
              href="/admin/add-pg"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5" />
              Add a PG Stay
            </Link>
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-stone-100 dark:divide-slate-800">
              {displayedPgs.map((pg) => (
                <div key={pg.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/property/${encodeURIComponent(pg.slug)}`}
                        className="font-bold text-sm text-slate-900 dark:text-white hover:text-primary-600 line-clamp-1"
                      >
                        {pg.title}
                      </Link>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {pg.city}, {pg.state} · {(pg.genderType || 'UNISEX').toLowerCase()}
                      </p>
                    </div>
                    <span className={`shrink-0 px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider ${getStatusPill(pg.status)}`}>
                      {(pg.status || 'APPROVED').replace(/_/g, ' ')}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-sm font-black text-slate-900 dark:text-white">
                      ₹{Number(pg.price || 0).toLocaleString('en-IN')}<span className="text-[10px] font-medium text-slate-400">/mo</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      {isAdmin && pg.status !== 'APPROVED' && (
                        <button
                          type="button"
                          disabled={updatingId === pg.id}
                          onClick={() => handleStatusChange(pg.id, 'APPROVED')}
                          className="px-2.5 py-1.5 rounded-lg bg-teal-50 text-teal-700 text-[10px] font-bold cursor-pointer"
                        >
                          Approve
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCopyLink(pg)}
                        className="p-1.5 rounded-lg border border-stone-200 dark:border-slate-700 text-slate-500 cursor-pointer"
                        aria-label="Copy link"
                      >
                        {copiedId === pg.id ? <Check className="w-3.5 h-3.5 text-teal-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <Link
                        href={`/admin/edit-pg?id=${pg.id}`}
                        className="p-1.5 rounded-lg border border-stone-200 dark:border-slate-700 text-slate-500"
                        aria-label="Edit"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDelete(pg.id)}
                        className="p-1.5 rounded-lg border border-stone-200 dark:border-slate-700 text-rose-500 cursor-pointer"
                        aria-label="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[700px]">
                <thead>
                  <tr className="bg-stone-50 dark:bg-slate-950/60 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-stone-200/80 dark:border-slate-800">
                    <th className="p-4 pl-6">Property</th>
                    <th className="p-4">Location</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Rent</th>
                    <th className="p-4 pr-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300">
                  {displayedPgs.map((pg) => (
                    <tr key={pg.id} className="hover:bg-stone-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="p-4 pl-6">
                        <Link
                          href={`/property/${encodeURIComponent(pg.slug)}`}
                          className="font-bold text-slate-900 dark:text-slate-100 hover:text-primary-600 transition-colors inline-flex items-center gap-1"
                        >
                          {pg.title}
                          <ExternalLink className="w-3 h-3 opacity-40" />
                        </Link>
                        <div className="text-[10px] text-slate-400 capitalize mt-0.5">
                          {(pg.genderType || 'UNISEX').toLowerCase()} · {(pg.sharingType || 'SINGLE').toLowerCase()}
                        </div>
                      </td>
                      <td className="p-4 text-slate-500 dark:text-slate-400">
                        {pg.city}, {pg.state}
                      </td>
                      <td className="p-4">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider whitespace-nowrap ${getStatusPill(pg.status)}`}>
                          {(pg.status || 'APPROVED').replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="p-4 font-extrabold text-slate-900 dark:text-slate-100 whitespace-nowrap tabular-nums">
                        ₹{Number(pg.price || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="p-4 pr-6 text-right">
                        <div className="flex justify-end items-center gap-1.5">
                          {isAdmin && pg.status !== 'APPROVED' && (
                            <button
                              type="button"
                              disabled={updatingId === pg.id}
                              onClick={() => handleStatusChange(pg.id, 'APPROVED')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                              title="Approve listing"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Approve
                            </button>
                          )}
                          {isAdmin && pg.status === 'PENDING_VERIFICATION' && (
                            <button
                              type="button"
                              disabled={updatingId === pg.id}
                              onClick={() => handleStatusChange(pg.id, 'REJECTED')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                              title="Reject listing"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCopyLink(pg)}
                            className="p-1.5 rounded-lg border border-stone-200 dark:border-slate-700 hover:bg-stone-100 dark:hover:bg-slate-800 text-slate-500 hover:text-teal-600 transition-colors cursor-pointer"
                            title="Copy property URL"
                          >
                            {copiedId === pg.id ? <Check className="w-4 h-4 text-teal-600" /> : <Copy className="w-4 h-4" />}
                          </button>
                          <Link
                            href={`/admin/edit-pg?id=${pg.id}`}
                            className="p-1.5 rounded-lg border border-stone-200 dark:border-slate-700 hover:bg-stone-100 dark:hover:bg-slate-800 text-slate-500 hover:text-primary-600 transition-colors cursor-pointer"
                            title="Edit Stay"
                          >
                            <Edit3 className="w-4 h-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(pg.id)}
                            className="p-1.5 rounded-lg border border-stone-200 dark:border-slate-700 hover:bg-stone-100 dark:hover:bg-slate-800 text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
                            title="Delete Stay"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {visiblePgs.length > visibleLimit && (
              <div className="p-4 border-t border-stone-100 dark:border-slate-800 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((n) => n + 50)}
                  className="px-5 py-2 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 active:scale-95 transition-all cursor-pointer"
                >
                  Load more ({visiblePgs.length - visibleLimit} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
