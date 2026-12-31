import React from 'react';
import * as Icons from 'lucide-react';

function StatIcon({ name, className }) {
  const IconComponent = Icons[name] || Icons.TrendingUp;
  return <IconComponent className={className} />;
}

export default function DashboardCard({
  title,
  value,
  icon = "TrendingUp",
  trend,
  color = "text-primary-600 bg-primary-50 dark:bg-primary-950/30 dark:text-primary-400",
}) {
  return (
    <div className="livio-card-lift bg-white dark:bg-slate-900 rounded-3xl border border-stone-200/80 dark:border-slate-800 p-5 shadow-2xs hover:shadow-md flex items-center justify-between gap-3">
      <div className="space-y-1.5 min-w-0">
        <span className="text-[10px] uppercase font-extrabold text-slate-400 tracking-wider block truncate">
          {title}
        </span>
        <h3 className="text-2xl font-black text-slate-900 dark:text-slate-100 tabular-nums">
          {value}
        </h3>
        {trend && (
          <span className="inline-block text-[10px] font-bold text-teal-700 bg-teal-50 dark:bg-teal-950/40 dark:text-teal-300 px-2 py-0.5 rounded-full">
            {trend}
          </span>
        )}
      </div>

      <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${color}`}>
        <StatIcon name={icon} className="w-5 h-5" />
      </div>
    </div>
  );
}
