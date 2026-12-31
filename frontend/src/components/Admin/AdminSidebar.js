"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  PlusCircle,
  MessageSquare,
  Star,
  Settings,
  ChevronLeft,
  Shield,
  Building2,
  User,
} from 'lucide-react';
import authService from '@/services/authService';

export default function AdminSidebar() {
  const pathname = usePathname();
  const [role, setRole] = useState(null);

  useEffect(() => {
    const cached = authService.getCurrentUser();
    if (cached?.role) setRole(cached.role);
    authService.getSessionUser().then((user) => {
      if (user?.role) setRole(user.role);
    });
  }, []);

  const isAdmin = role === 'ROLE_ADMIN';

  const menuItems = [
    { name: isAdmin ? 'Overview' : 'My Listings', path: '/admin', icon: LayoutDashboard },
    { name: 'Add PG', path: '/admin/add-pg', icon: PlusCircle },
    { name: isAdmin ? 'Inquiries' : 'My Leads', path: '/admin/inquiries', icon: MessageSquare },
    { name: isAdmin ? 'Reviews' : 'Guest Reviews', path: '/admin/reviews', icon: Star },
    { name: 'Settings', path: '/admin/settings', icon: Settings },
  ];

  return (
    <aside className="w-full md:w-64 shrink-0 bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-800 p-4 md:p-6 shadow-sm md:sticky md:top-24 space-y-4 md:space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between md:justify-start gap-2.5 md:pb-4 md:border-b border-slate-100 dark:border-slate-700">
        <div className="flex items-center gap-2">
          <div className={`p-2 rounded-xl ${isAdmin ? 'bg-purple-50 text-purple-600 dark:bg-purple-950/40 dark:text-purple-300' : 'bg-rose-50 text-primary-600 dark:bg-rose-950/40 dark:text-rose-300'}`}>
            {isAdmin ? <Shield className="w-4 h-4" /> : <Building2 className="w-4 h-4" />}
          </div>
          <div>
            <span className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider block leading-tight">
              {isAdmin ? 'Admin Console' : 'Host Studio'}
            </span>
            <span className="text-[10px] font-semibold text-slate-400">
              {isAdmin ? 'Full platform access' : 'Manage your properties'}
            </span>
          </div>
        </div>
        <Link
          href="/account"
          className="md:hidden inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-primary-600"
        >
          <User className="w-3.5 h-3.5" />
          Account
        </Link>
      </div>

      {/* Responsive nav: horizontal pills on mobile, vertical stack on desktop */}
      <nav className="flex md:flex-col gap-1.5 overflow-x-auto no-scrollbar pb-1 md:pb-0">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.path;

          return (
            <Link
              key={item.path}
              href={item.path}
              className={`shrink-0 flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer active:scale-[0.98] ${
                isActive
                  ? 'bg-primary-600 text-white shadow-sm shadow-primary-500/20'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* Footer links (desktop) */}
      <div className="hidden md:flex flex-col gap-2 pt-4 border-t border-slate-100 dark:border-slate-700">
        <Link
          href="/account"
          className="flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          <User className="w-4 h-4" />
          <span>My Account</span>
        </Link>
        <Link
          href="/"
          className="flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to Marketplace</span>
        </Link>
      </div>
    </aside>
  );
}
