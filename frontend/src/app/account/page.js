"use client";

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  User,
  Heart,
  Star,
  ShieldCheck,
  Building2,
  LogOut,
  Save,
  Trash2,
  Loader2,
  CheckCircle2,
  ShieldAlert,
  ArrowRight,
  Lock,
  Sparkles,
  ExternalLink,
  MapPin,
} from 'lucide-react';
import authService from '@/services/authService';
import pgService from '@/services/pgService';
import reviewService from '@/services/reviewService';
import RatingStars from '@/components/Details/RatingStars';

const ROLE_LABELS = {
  ROLE_ADMIN: { label: 'Administrator', tone: 'bg-purple-100 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300' },
  ROLE_OWNER: { label: 'PG Host / Owner', tone: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' },
  ROLE_USER: { label: 'Resident / Seeker', tone: 'bg-sky-100 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300' },
};

function AccountContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const wantsHost = searchParams.get('becomeHost') === '1';
  const tabParam = searchParams.get('tab');

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(() => {
    if (wantsHost) return 'host';
    if (['profile', 'favorites', 'reviews', 'security', 'host'].includes(tabParam)) return tabParam;
    return 'profile';
  });

  // Profile form
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);

  // Password form
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPw, setUpdatingPw] = useState(false);

  // Data
  const [favorites, setFavorites] = useState([]);
  const [myReviews, setMyReviews] = useState([]);
  const [upgrading, setUpgrading] = useState(false);

  const [notice, setNotice] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const profile = await authService.getSessionUser();
      if (!active) return;
      if (!profile) {
        router.replace('/login?next=/account');
        return;
      }
      setUser(profile);
      setName(profile.name || '');
      setPhone(profile.phone || '');
      setCity(profile.city || '');
      setBio(profile.bio || '');

      const [favs, revs] = await Promise.all([
        pgService.getFavorites().catch(() => []),
        reviewService.getMine(profile.id).catch(() => []),
      ]);
      if (!active) return;
      setFavorites(favs || []);
      setMyReviews(revs || []);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [router]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await authService.updateProfile({ name, phone, city, bio });
      setUser(updated);
      setNotice('Profile updated successfully!');
    } catch (err) {
      setError(err.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setUpdatingPw(true);
    setError(null);
    setNotice(null);
    try {
      await authService.updatePassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setNotice('Password changed successfully!');
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingPw(false);
    }
  };

  const handleDeleteReview = async (id) => {
    if (!window.confirm('Delete this review permanently?')) return;
    try {
      await reviewService.delete(id);
      setMyReviews((prev) => prev.filter((r) => r.id !== id));
      setNotice('Review removed.');
    } catch (err) {
      setError(err.message || 'Could not delete review.');
    }
  };

  const handleUpgradeToOwner = async () => {
    setUpgrading(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await authService.upgradeToOwner();
      setUser(updated);
      setNotice('Host account enabled! Redirecting to your Host Studio...');
      setTimeout(() => router.push('/admin'), 1000);
    } catch (err) {
      setError(err.message);
    } finally {
      setUpgrading(false);
    }
  };

  const handleLogout = async () => {
    await authService.logout();
    router.push('/');
    router.refresh();
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-slate-400">
        <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
        <p className="text-xs font-bold">Loading your dashboard...</p>
      </div>
    );
  }

  const roleMeta = ROLE_LABELS[user.role] || ROLE_LABELS.ROLE_USER;
  const isStaff = user.role === 'ROLE_ADMIN' || user.role === 'ROLE_OWNER';

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'favorites', label: `Wishlists (${favorites.length})`, icon: Heart },
    { id: 'reviews', label: `My Reviews (${myReviews.length})`, icon: Star },
    { id: 'security', label: 'Security', icon: Lock },
    ...(!isStaff ? [{ id: 'host', label: 'Become a Host', icon: Building2 }] : []),
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-24 md:pb-12 space-y-6">
      {/* Hero Profile Header */}
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-slate-900 via-[#111827] to-[#042F2E] text-white p-6 sm:p-8 shadow-xl animate-card-enter">
        <div className="absolute -top-16 -right-16 w-64 h-64 rounded-full bg-primary-500/20 blur-3xl pointer-events-none animate-pulse-slow" />
        <div className="absolute -bottom-20 -left-12 w-56 h-56 rounded-full bg-teal-500/20 blur-3xl pointer-events-none animate-pulse-slow" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-primary-500 to-rose-400 flex items-center justify-center text-2xl sm:text-3xl font-black shadow-lg overflow-hidden shrink-0">
              {user.profile_picture ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.profile_picture} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                (user.name || 'U').charAt(0).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black truncate">{user.name}</h1>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${roleMeta.tone}`}>
                  {roleMeta.label}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 truncate mt-0.5">
                {user.email || user.phone || 'Signed-in member'}
              </p>
              {user.city && (
                <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-1">
                  <MapPin className="w-3 h-3 text-primary-400" />
                  {user.city}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isStaff && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-slate-900 font-bold text-xs shadow-sm hover:bg-slate-100 active:scale-95 transition-all"
              >
                <Building2 className="w-4 h-4 text-primary-600" />
                Open {user.role === 'ROLE_ADMIN' ? 'Admin Console' : 'Host Studio'}
              </Link>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-bold text-xs transition-all cursor-pointer active:scale-95"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Mini Metrics */}
        <div className="relative z-10 grid grid-cols-3 gap-3 mt-6 pt-5 border-t border-white/10 text-center sm:text-left">
          <div>
            <div className="text-xl sm:text-2xl font-black">{favorites.length}</div>
            <div className="text-[10px] sm:text-xs text-slate-400 font-semibold">Saved Stays</div>
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black">{myReviews.length}</div>
            <div className="text-[10px] sm:text-xs text-slate-400 font-semibold">Reviews Posted</div>
          </div>
          <div>
            <div className="text-sm sm:text-base font-black text-emerald-400 flex items-center justify-center sm:justify-start gap-1">
              <ShieldCheck className="w-4 h-4" />
              Active
            </div>
            <div className="text-[10px] sm:text-xs text-slate-400 font-semibold">Account Status</div>
          </div>
        </div>
      </section>

      {/* Tab Strip (horizontally scrollable on mobile) */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => { setActiveTab(tab.id); setNotice(null); setError(null); }}
              className={`shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold border transition-all cursor-pointer active:scale-95 ${
                active
                  ? 'bg-primary-600 border-primary-600 text-white shadow-md shadow-primary-500/20'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {notice && (
        <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/40 p-4 rounded-2xl flex items-center gap-2.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 p-4 rounded-2xl flex items-center gap-2.5 text-xs font-bold text-rose-700 dark:text-rose-300 animate-fade-in">
          <ShieldAlert className="w-4 h-4 text-rose-500 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Tab Content */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-8 shadow-sm animate-fade-in">
        {activeTab === 'profile' && (
          <div className="space-y-8">
            <form onSubmit={handleSaveProfile} className="space-y-5 max-w-2xl">
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white">Personal Details</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Keep your contact details up to date for faster booking responses.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold outline-none focus:border-primary-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Phone Number</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold outline-none focus:border-primary-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Preferred City</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Bangalore, Pune, Hyderabad"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold outline-none focus:border-primary-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Short Bio</label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Tell hosts a bit about yourself (student, working professional, preferred move-in)..."
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold outline-none resize-none focus:border-primary-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer active:scale-95 disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </form>

          {/* Quick Workspace & Portals Directory */}
          <div className="pt-6 border-t border-stone-200 dark:border-slate-800 space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Quick Access to All Pages &amp; Dashboards
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                { label: 'My Wishlists', desc: `${favorites.length} saved stays`, href: '/favorites', tone: 'bg-rose-50 text-rose-700 border-rose-200/70 dark:bg-rose-950/30 dark:text-rose-300 dark:border-rose-900/50' },
                { label: 'Browse All Stays', desc: 'Search with duration & time', href: '/search', tone: 'bg-sky-50 text-sky-700 border-sky-200/70 dark:bg-sky-950/30 dark:text-sky-300 dark:border-sky-900/50' },
                { label: 'List Your PG', desc: 'Submit a new property free', href: '/list-your-pg', tone: 'bg-teal-50 text-teal-700 border-teal-200/70 dark:bg-teal-950/30 dark:text-teal-300 dark:border-teal-900/50' },
                ...(isStaff
                  ? [
                      { label: user.role === 'ROLE_ADMIN' ? 'Admin Console' : 'Host Studio', desc: 'Manage listings & approvals', href: '/admin', tone: 'bg-indigo-50 text-indigo-700 border-indigo-200/70 dark:bg-indigo-950/30 dark:text-indigo-300 dark:border-indigo-900/50' },
                      { label: 'Leads & Inquiries', desc: 'Respond to seekers', href: '/admin/inquiries', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-900/50' },
                      { label: 'Guest Reviews', desc: 'Track & moderate feedback', href: '/admin/reviews', tone: 'bg-amber-50 text-amber-800 border-amber-200/70 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-900/50' },
                    ]
                  : [
                      { label: 'Become a Host', desc: 'Unlock Host Studio & leads', href: '/account?tab=host', tone: 'bg-indigo-50 text-indigo-700 border-indigo-200/70 dark:bg-indigo-950/30 dark:text-indigo-300 dark:border-indigo-900/50' },
                      { label: 'PG Guides & Blog', desc: 'Rent guides & checklists', href: '/blog', tone: 'bg-amber-50 text-amber-800 border-amber-200/70 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-900/50' },
                      { label: 'Help Centre', desc: 'Contact Livio support', href: '/contact-us', tone: 'bg-stone-100 text-stone-700 border-stone-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700' },
                    ]),
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`p-3.5 rounded-2xl border hover:-translate-y-0.5 active:scale-[0.98] transition-all shadow-2xs hover:shadow-sm ${item.tone}`}
                >
                  <div className="text-xs font-extrabold">{item.label}</div>
                  <div className="text-[11px] opacity-80 mt-0.5">{item.desc}</div>
                </Link>
              ))}
            </div>
          </div>
          </div>
        )}

        {activeTab === 'favorites' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-black text-slate-900 dark:text-white">Saved Wishlists</h2>
              <Link href="/favorites" className="text-xs font-bold text-primary-600 hover:underline">
                Open full wishlist
              </Link>
            </div>
            {favorites.length === 0 ? (
              <div className="text-center py-12 space-y-3">
                <Heart className="w-9 h-9 text-slate-300 dark:text-slate-700 mx-auto" />
                <p className="text-sm font-bold text-slate-600 dark:text-slate-300">No saved stays yet</p>
                <Link href="/search" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold">
                  Explore PGs
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {favorites.slice(0, 6).map((pg) => (
                  <Link
                    key={pg.id}
                    href={`/property/${encodeURIComponent(pg.slug)}`}
                    className="group livio-card-lift rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-800/50"
                  >
                    {pg.images?.[0]?.url && (
                      <div className="aspect-[16/10] overflow-hidden bg-slate-200 dark:bg-slate-800">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={pg.images[0].url} alt={pg.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                      </div>
                    )}
                    <div className="p-3.5">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">{pg.title}</h3>
                      <p className="text-xs text-slate-500 truncate">{pg.city}</p>
                      <p className="text-xs font-black text-primary-600 mt-1">
                        ₹{Number(pg.priceTriple || pg.priceDouble || pg.price || 0).toLocaleString('en-IN')}/mo
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'reviews' && (
          <div className="space-y-4">
            <h2 className="text-lg font-black text-slate-900 dark:text-white">My Reviews</h2>
            {myReviews.length === 0 ? (
              <div className="text-center py-12 space-y-2">
                <Star className="w-9 h-9 text-slate-300 dark:text-slate-700 mx-auto" />
                <p className="text-sm font-bold text-slate-600 dark:text-slate-300">You haven&apos;t reviewed any PG yet</p>
                <p className="text-xs text-slate-400">Share your stay experience to help future residents.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {myReviews.map((rev) => (
                  <div key={rev.id} className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <RatingStars rating={rev.rating} size={3.5} />
                          <span className="text-xs font-bold text-slate-500">
                            {new Date(rev.createdAt).toLocaleDateString('en-IN')}
                          </span>
                        </div>
                        {rev.pg?.slug && (
                          <Link
                            href={`/property/${encodeURIComponent(rev.pg.slug)}`}
                            className="inline-flex items-center gap-1 text-xs font-bold text-primary-600 hover:underline mt-1"
                          >
                            {rev.pg.title}
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteReview(rev.id)}
                        className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                        title="Delete review"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                      &ldquo;{rev.comment}&rdquo;
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'security' && (
          <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white">Security &amp; Password</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Set or update your password. Google/OTP users can also set a backup password here.
              </p>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">New Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm outline-none focus:border-primary-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Confirm New Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm outline-none focus:border-primary-500"
              />
            </div>
            <button
              type="submit"
              disabled={updatingPw}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-xs cursor-pointer active:scale-95 transition-all disabled:opacity-60"
            >
              {updatingPw ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
              <span>{updatingPw ? 'Updating...' : 'Update Password'}</span>
            </button>
          </form>
        )}

        {activeTab === 'host' && !isStaff && (
          <div className="max-w-xl space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/40 text-primary-600 dark:text-rose-300 text-[11px] font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              Host Studio
            </div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white">
              Own a PG, Hostel, or Co-Living Space?
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Upgrade your account to a PG Host profile to add properties, upload room photos, track enquiries from seekers, and monitor resident reviews from your own dashboard.
            </p>
            <button
              type="button"
              onClick={handleUpgradeToOwner}
              disabled={upgrading}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-primary-600 to-rose-500 hover:from-primary-700 hover:to-rose-600 text-white font-bold text-sm shadow-lg shadow-primary-500/25 cursor-pointer active:scale-95 transition-all disabled:opacity-60"
            >
              {upgrading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Building2 className="w-4 h-4" />}
              <span>{upgrading ? 'Enabling Host Studio...' : 'Enable Host Account'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center"><Loader2 className="w-7 h-7 animate-spin text-primary-500" /></div>}>
      <AccountContent />
    </Suspense>
  );
}
