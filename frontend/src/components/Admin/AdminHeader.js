"use client";

import React, { useEffect, useState } from 'react';
import authService from '../../services/authService';

export default function AdminHeader({
  title = "Overview",
  subtitle = "Manage listing data and coordinate requests.",
  action = null,
}) {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const cached = authService.getCurrentUser();
    if (cached) setUser(cached);
    authService.getSessionUser().then((fresh) => {
      if (fresh) setUser(fresh);
    });
  }, []);

  const roleLabel =
    user?.role === 'ROLE_ADMIN'
      ? 'Admin Profile'
      : user?.role === 'ROLE_OWNER'
      ? 'Host Profile'
      : 'Account';
  const initial = (user?.name || user?.email || 'U').trim().charAt(0).toUpperCase();

  return (
    <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-stone-200 dark:border-slate-800 gap-4 mb-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
          {title}
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{subtitle}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {action}
        {user && (
          <div className="flex items-center space-x-3 bg-stone-50 dark:bg-slate-900 px-3.5 py-2 rounded-2xl border border-stone-200/80 dark:border-slate-800 shadow-2xs w-fit">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary-500 to-rose-600 text-white flex items-center justify-center font-black text-xs shadow-sm">
              {initial}
            </div>
            <div>
              <span className="text-[9px] font-extrabold text-teal-700 dark:text-teal-400 uppercase tracking-wider block leading-tight">
                {roleLabel}
              </span>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 leading-tight">
                {user.name || user.email || 'Member'}
              </span>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
