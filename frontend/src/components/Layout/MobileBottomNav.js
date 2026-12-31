"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Compass,
  Search,
  Heart,
  User,
  PlusCircle,
  LayoutDashboard,
  MessageSquare,
  Star,
  Building2,
} from 'lucide-react';
import authService from '@/services/authService';
import { AUTH_ENABLED } from '@/config';
import { usePreferences } from '@/context/PreferencesContext';

export default function MobileBottomNav() {
  const pathname = usePathname();
  const [user, setUser] = useState(null);
  const [pressedKey, setPressedKey] = useState(null);
  const { favoriteIds, setIsSearchModalOpen } = usePreferences();

  useEffect(() => {
    const sync = () => setUser(authService.getCurrentUser());
    sync();
    window.addEventListener('livio-auth-changed', sync);
    return () => window.removeEventListener('livio-auth-changed', sync);
  }, []);

  const role = user?.role;
  const isAdmin = role === 'ROLE_ADMIN';
  const isOwner = role === 'ROLE_OWNER';
  const favCount = favoriteIds?.size || 0;

  const triggerPress = (key) => {
    setPressedKey(key);
    setTimeout(() => setPressedKey((cur) => (cur === key ? null : cur)), 220);
  };

  let items;

  if (isAdmin) {
    items = [
      {
        key: 'explore',
        label: 'Explore',
        href: '/',
        icon: Compass,
        active: pathname === '/',
      },
      {
        key: 'console',
        label: 'Console',
        href: '/admin',
        icon: LayoutDashboard,
        active: pathname === '/admin' || pathname === '/admin/edit-pg',
      },
      {
        key: 'inbox',
        label: 'Leads',
        href: '/admin/inquiries',
        icon: MessageSquare,
        active: pathname === '/admin/inquiries',
      },
      {
        key: 'reviews',
        label: 'Reviews',
        href: '/admin/reviews',
        icon: Star,
        active: pathname === '/admin/reviews',
      },
      {
        key: 'account',
        label: 'Account',
        href: '/account',
        icon: User,
        active: pathname === '/account' || pathname === '/admin/settings',
      },
    ];
  } else if (isOwner) {
    items = [
      {
        key: 'explore',
        label: 'Explore',
        href: '/',
        icon: Compass,
        active: pathname === '/',
      },
      {
        key: 'listings',
        label: 'My PGs',
        href: '/admin',
        icon: Building2,
        active: pathname === '/admin' || pathname === '/admin/edit-pg',
      },
      {
        key: 'add',
        label: 'Add PG',
        href: '/admin/add-pg',
        icon: PlusCircle,
        active: pathname === '/admin/add-pg',
        isPrimary: true,
      },
      {
        key: 'leads',
        label: 'Leads',
        href: '/admin/inquiries',
        icon: MessageSquare,
        active: pathname === '/admin/inquiries',
      },
      {
        key: 'account',
        label: 'Account',
        href: '/account',
        icon: User,
        active: pathname === '/account' || pathname === '/admin/settings',
      },
    ];
  } else {
    items = [
      {
        key: 'explore',
        label: 'Explore',
        href: '/',
        icon: Compass,
        active: pathname === '/',
      },
      {
        key: 'search',
        label: 'Search',
        href: '/search',
        icon: Search,
        active: pathname === '/search',
        opensSearchModal: pathname === '/' || pathname === '/search',
      },
      {
        key: 'saved',
        label: 'Saved',
        href: '/favorites',
        icon: Heart,
        active: pathname === '/favorites',
        badge: favCount > 0 ? (favCount > 9 ? '9+' : String(favCount)) : null,
      },
      {
        key: 'list',
        label: 'List PG',
        href: '/list-your-pg',
        icon: PlusCircle,
        active: pathname === '/list-your-pg',
        isPrimary: true,
      },
      {
        key: 'account',
        label: user ? 'Account' : AUTH_ENABLED ? 'Log in' : 'About',
        href: user ? '/account' : AUTH_ENABLED ? '/login' : '/about-us',
        icon: User,
        active:
          pathname === '/account' ||
          pathname === '/login' ||
          pathname === '/register' ||
          pathname === '/forgot-password',
      },
    ];
  }

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 px-3 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-1 pointer-events-none">
      <nav
        aria-label="Mobile navigation"
        className="pointer-events-auto livio-glass max-w-md mx-auto rounded-[1.75rem] border border-stone-200/85 dark:border-slate-700/80 shadow-[0_12px_36px_rgba(15,23,42,0.14)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.55)] px-1.5 py-1.5"
      >
        <div className="grid grid-cols-5 items-center gap-0.5">
          {items.map((item) => {
            const Icon = item.icon;
            const isPressed = pressedKey === item.key;

            const inner = (
              <>
                <span
                  className={`relative flex items-center justify-center w-11 h-7 rounded-2xl transition-all duration-300 ${
                    item.active
                      ? item.isPrimary
                        ? 'bg-gradient-to-r from-primary-600 to-rose-500 text-white shadow-md shadow-primary-500/30 animate-nav-pill'
                        : 'bg-primary-500/12 dark:bg-primary-500/20 text-primary-600 dark:text-primary-400 animate-nav-pill'
                      : item.isPrimary
                      ? 'text-teal-700 dark:text-teal-400 bg-teal-50/80 dark:bg-teal-950/40'
                      : 'text-slate-500 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white'
                  } ${isPressed ? 'scale-90' : item.active ? '-translate-y-0.5' : ''}`}
                >
                  <Icon
                    className={`w-[19px] h-[19px] transition-all duration-200 ${
                      item.active ? 'stroke-[2.5]' : 'stroke-[1.9]'
                    } ${item.key === 'saved' && favCount > 0 && item.active ? 'fill-primary-500 text-primary-500' : ''}`}
                  />
                  {item.badge && (
                    <span className="absolute -top-1 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-primary-600 text-white text-[9px] font-black flex items-center justify-center ring-2 ring-white dark:ring-slate-900 animate-nav-pill">
                      {item.badge}
                    </span>
                  )}
                </span>
                <span
                  className={`text-[10px] leading-tight tracking-tight transition-all duration-200 ${
                    item.active
                      ? 'font-extrabold text-primary-600 dark:text-primary-400'
                      : 'font-semibold text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {item.label}
                </span>
                {item.active && (
                  <span className="absolute -bottom-0.5 w-1 h-1 rounded-full bg-primary-500 animate-nav-pill" />
                )}
              </>
            );

            const sharedClass =
              'group relative flex flex-col items-center justify-center gap-0.5 py-1 rounded-2xl transition-transform duration-150 active:scale-90 cursor-pointer';

            if (item.opensSearchModal) {
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    triggerPress(item.key);
                    setIsSearchModalOpen(true);
                  }}
                  aria-label="Open search"
                  className={sharedClass}
                >
                  {inner}
                </button>
              );
            }

            return (
              <Link
                key={item.key}
                href={item.href}
                onClick={() => triggerPress(item.key)}
                aria-current={item.active ? 'page' : undefined}
                className={sharedClass}
              >
                {inner}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
