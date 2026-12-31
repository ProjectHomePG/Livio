"use client";

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import {
  Menu,
  User,
  Heart,
  Shield,
  LogOut,
  HelpCircle,
  Map,
  List,
  MessageSquare,
  Star,
  BookOpen,
  CalendarCheck,
  GitCompareArrows,
  MailQuestion,
} from 'lucide-react';
import authService from '@/services/authService';
import { AUTH_ENABLED } from '@/config';
import LivioLogo from '../Shared/LivioLogo';
import AirbnbSearchBar from '../Home/AirbnbSearchBar';
import ThemeToggle from '../Shared/ThemeToggle';
import { usePreferences } from '@/context/PreferencesContext';

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const {
    isMapView,
    toggleMapView,
    setIsMapView,
    compareIds,
  } = usePreferences();

  const [user, setUser] = useState(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);

  useEffect(() => {
    const refreshUser = () => {
      setUser(authService.getCurrentUser());
    };
    refreshUser();

    authService.getSessionUser().then((sessionUser) => {
      if (sessionUser) setUser(sessionUser);
    });

    const { data: authListener } = authService.onAuthStateChange?.((updatedUser) => {
      setUser(updatedUser);
    }) || {};

    window.addEventListener('livio-auth-changed', refreshUser);
    return () => {
      authListener?.subscription?.unsubscribe?.();
      window.removeEventListener('livio-auth-changed', refreshUser);
    };
  }, []);

  useEffect(() => {
    function handleClickOutside(e) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await authService.logout();
    setUser(null);
    setUserMenuOpen(false);
    router.push('/');
  };

  const handleToggleMap = () => {
    if (pathname !== '/' && pathname !== '/search') {
      setIsMapView(true);
      router.push('/');
    } else {
      toggleMapView();
    }
  };

  const compareCount = compareIds?.length || 0;

  const primaryLinks = [
    {
      href: '/bookings',
      label: 'Bookings',
      icon: CalendarCheck,
      active: pathname === '/bookings',
      activeTone: 'bg-primary-50 text-primary-700 border-primary-200 dark:bg-primary-950/40 dark:text-primary-300 dark:border-primary-800/60',
    },
    {
      href: '/enquiries',
      label: 'Enquiries',
      icon: MailQuestion,
      active: pathname === '/enquiries',
      activeTone: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800/60',
    },
    {
      href: '/compare',
      label: 'Compare',
      icon: GitCompareArrows,
      active: pathname === '/compare',
      badge: compareCount > 0 ? String(compareCount) : null,
      activeTone: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800/60',
    },
  ];

  return (
    <header className="sticky top-0 z-40 w-full livio-glass border-b border-stone-200/80 dark:border-slate-800/90 shadow-2xs transition-colors">
      <div className="max-w-[2520px] mx-auto px-3 sm:px-6 md:px-10 xl:px-20">
        <div className="flex items-center justify-between h-16 sm:h-20 gap-2 sm:gap-4">
          {/* 1. Left: Brand Logo */}
          <div className="flex-shrink-0">
            <Link href="/" className="inline-block focus:outline-none" aria-label="Livio Home">
              <LivioLogo />
            </Link>
          </div>

          {/* 2. Center: Search Bar (with Duration & Time) */}
          <div className="flex-1 flex justify-center items-center px-1 sm:px-2 min-w-0 max-w-xl">
            <AirbnbSearchBar />
          </div>

          {/* 3. Right: Bookings, Enquiries, Compare, Map Toggle, Theme & User Menu */}
          <div className="flex items-center gap-1 sm:gap-1.5 flex-shrink-0">
            <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1 mr-1">
              {primaryLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-bold border transition-all duration-200 active:scale-95 whitespace-nowrap ${
                      item.active
                        ? `${item.activeTone} shadow-xs`
                        : 'border-transparent text-slate-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                    {item.badge && (
                      <span className="min-w-[16px] h-[16px] px-1 rounded-full bg-indigo-600 text-white text-[10px] font-black flex items-center justify-center animate-nav-pill">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
            {/* Show Map / List Toggle Button */}
            <button
              type="button"
              onClick={handleToggleMap}
              className={`flex items-center justify-center p-2 sm:px-3 sm:py-2 md:px-3.5 rounded-full border text-xs font-bold transition-all cursor-pointer shadow-xs active:scale-95 ${
                isMapView
                  ? 'border-primary-500 bg-primary-50 dark:bg-primary-950/40 text-primary-600 dark:text-primary-300 ring-2 ring-primary-500/20'
                  : 'border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800/80 hover:bg-stone-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200'
              }`}
              aria-label={isMapView ? 'Show list view' : 'Show map view'}
              title={isMapView ? 'Show list view' : 'Show map view'}
            >
              {isMapView ? (
                <>
                  <List className="w-4 h-4 sm:w-3.5 sm:h-3.5 stroke-[2.5]" />
                  <span className="hidden lg:inline ml-1.5">Show list</span>
                </>
              ) : (
                <>
                  <Map className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-primary-500 stroke-[2.2]" />
                  <span className="hidden lg:inline ml-1.5">Show map</span>
                </>
              )}
            </button>

            <ThemeToggle />

            {/* Quick Auth Pills when signed out (Wide Desktop so Search + Bookings/Enquiries/Compare never crowd) */}
            {AUTH_ENABLED && !user && (
              <div className="hidden 2xl:flex items-center gap-1.5">
                <Link
                  href="/login"
                  className="px-3.5 py-2 rounded-full text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  className="px-4 py-2 rounded-full text-xs font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 shadow-xs active:scale-95 transition-all whitespace-nowrap"
                >
                  Sign up
                </Link>
              </div>
            )}

            {/* User Profile Pill Menu */}
            <div ref={userMenuRef} className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="flex items-center gap-2 py-1.5 px-2.5 sm:px-3 rounded-full border border-stone-300 dark:border-slate-700 hover:shadow-md transition-all cursor-pointer bg-white dark:bg-slate-900"
                aria-label="Main navigation menu"
                aria-expanded={userMenuOpen}
              >
                <Menu className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-slate-800 text-white flex items-center justify-center text-xs font-bold overflow-hidden">
                  {user ? (
                    user.name ? user.name.charAt(0).toUpperCase() : 'U'
                  ) : (
                    <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
                  )}
                </div>
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 top-full mt-2 w-64 bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl shadow-modal py-2 z-50 animate-dropdown-enter">
                  {user ? (
                    <>
                      <div className="px-4 py-3 border-b border-stone-100 dark:border-slate-800">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                            {user.name}
                          </div>
                          <span className={`shrink-0 text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full ${
                            user.role === 'ROLE_ADMIN'
                              ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300'
                              : user.role === 'ROLE_OWNER'
                              ? 'bg-teal-100 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300'
                              : 'bg-stone-100 text-stone-600 dark:bg-slate-800 dark:text-slate-300'
                          }`}>
                            {user.role === 'ROLE_ADMIN' ? 'Admin' : user.role === 'ROLE_OWNER' ? 'Host' : 'Seeker'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                          {user.email || user.phone}
                        </div>
                      </div>

                      <div className="py-1">
                        <Link
                          href="/account"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-3 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-sky-950/30"
                        >
                          <User className="w-4 h-4 text-sky-500" />
                          <span>My Account</span>
                        </Link>
                        <Link
                          href="/bookings"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-3 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-primary-50 dark:hover:bg-primary-950/30"
                        >
                          <CalendarCheck className="w-4 h-4 text-primary-500" />
                          <span>My Bookings</span>
                        </Link>
                        <Link
                          href="/enquiries"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-3 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-teal-50 dark:hover:bg-teal-950/30"
                        >
                          <MailQuestion className="w-4 h-4 text-teal-500" />
                          <span>My Enquiries</span>
                        </Link>
                        <Link
                          href="/compare"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center justify-between px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/30"
                        >
                          <span className="flex items-center gap-3">
                            <GitCompareArrows className="w-4 h-4 text-indigo-500" />
                            <span>Compare PGs</span>
                          </span>
                          {compareCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-black">
                              {compareCount}
                            </span>
                          )}
                        </Link>
                        <Link
                          href="/favorites"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-3 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        >
                          <Heart className="w-4 h-4 text-rose-500" />
                          <span>Wishlists</span>
                        </Link>

                        {(user.role === 'ROLE_ADMIN' || user.role === 'ROLE_OWNER') && (
                          <>
                            <div className="px-4 pt-2 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                              {user.role === 'ROLE_ADMIN' ? 'Admin Console' : 'Host Studio'}
                            </div>
                            <Link
                              href="/admin"
                              onClick={() => setUserMenuOpen(false)}
                              className="flex items-center gap-3 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/30"
                            >
                              <Shield className="w-4 h-4 text-indigo-500" />
                              <span>{user.role === 'ROLE_ADMIN' ? 'Admin Dashboard' : 'My PG Listings'}</span>
                            </Link>
                            <Link
                              href="/admin/inquiries"
                              onClick={() => setUserMenuOpen(false)}
                              className="flex items-center gap-3 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-teal-50 dark:hover:bg-teal-950/30"
                            >
                              <MessageSquare className="w-4 h-4 text-teal-500" />
                              <span>{user.role === 'ROLE_ADMIN' ? 'All Inquiries' : 'My Leads'}</span>
                            </Link>
                            <Link
                              href="/admin/reviews"
                              onClick={() => setUserMenuOpen(false)}
                              className="flex items-center gap-3 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                            >
                              <Star className="w-4 h-4 text-amber-500" />
                              <span>{user.role === 'ROLE_ADMIN' ? 'Review Moderation' : 'Guest Reviews'}</span>
                            </Link>
                          </>
                        )}
                      </div>

                      <div className="border-t border-stone-100 dark:border-slate-800 pt-1">
                        <Link
                          href="/contact-us"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-3 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-stone-50 dark:hover:bg-slate-800"
                        >
                          <HelpCircle className="w-4 h-4 text-slate-500" />
                          <span>Help Centre</span>
                        </Link>
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="w-full flex items-center gap-3 px-4 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-left cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>Log out</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="py-1">
                      {AUTH_ENABLED && (
                        <div className="px-3 pb-2 mb-1.5 border-b border-stone-100 dark:border-slate-800 flex gap-2">
                          <Link
                            href="/login"
                            onClick={() => setUserMenuOpen(false)}
                            className="flex-1 text-center py-2 rounded-xl border border-stone-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 hover:bg-stone-50 dark:hover:bg-slate-800"
                          >
                            Log in
                          </Link>
                          <Link
                            href="/register"
                            onClick={() => setUserMenuOpen(false)}
                            className="flex-1 text-center py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90"
                          >
                            Sign up
                          </Link>
                        </div>
                      )}
                      <div className="px-4 pt-1 pb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        Dashboards &amp; Portals
                      </div>
                      <Link
                        href="/bookings"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-3 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-primary-50 dark:hover:bg-primary-950/30"
                      >
                        <CalendarCheck className="w-4 h-4 text-primary-500" />
                        <span>Bookings</span>
                      </Link>
                      <Link
                        href="/enquiries"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-3 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-teal-50 dark:hover:bg-teal-950/30"
                      >
                        <MailQuestion className="w-4 h-4 text-teal-500" />
                        <span>Enquiries</span>
                      </Link>
                      <Link
                        href="/compare"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center justify-between px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/30"
                      >
                        <span className="flex items-center gap-3">
                          <GitCompareArrows className="w-4 h-4 text-indigo-500" />
                          <span>Compare PGs</span>
                        </span>
                        {compareCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-black">
                            {compareCount}
                          </span>
                        )}
                      </Link>
                      <Link
                        href="/account"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-3 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-sky-950/30"
                      >
                        <User className="w-4 h-4 text-sky-500" />
                        <span>Seeker Account</span>
                      </Link>
                      <Link
                        href="/favorites"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-3 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      >
                        <Heart className="w-4 h-4 text-rose-500" />
                        <span>Wishlists</span>
                      </Link>
                      <Link
                        href="/admin"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-3 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/30"
                      >
                        <Shield className="w-4 h-4 text-indigo-500" />
                        <span>Host &amp; Admin Studio</span>
                      </Link>
                      <Link
                        href="/blog"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-3 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                      >
                        <BookOpen className="w-4 h-4 text-amber-500" />
                        <span>PG Guides &amp; Blog</span>
                      </Link>
                      <Link
                        href="/contact-us"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-3 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-stone-50 dark:hover:bg-slate-800"
                      >
                        <HelpCircle className="w-4 h-4 text-slate-500" />
                        <span>Help Centre</span>
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
