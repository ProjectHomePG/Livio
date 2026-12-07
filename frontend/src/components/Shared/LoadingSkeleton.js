import React from 'react';

/**
 * LoadingSkeleton component.
 * Renders shimmer animations matching the PGCard grid geometry.
 */
export default function LoadingSkeleton({ type = "GRID", count = 8 }) {
  if (type === "GRID") {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 min-[1920px]:grid-cols-6 gap-x-4 sm:gap-x-6 gap-y-8 sm:gap-y-10 w-full">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="flex flex-col space-y-3">
            <div className="aspect-[20/19] w-full rounded-2xl bg-slate-200 dark:bg-slate-800 animate-shimmer" />
            <div className="space-y-2 px-0.5">
              <div className="flex justify-between items-center gap-2">
                <div className="h-4 w-3/4 bg-slate-200 dark:bg-slate-800 rounded-md animate-shimmer" />
                <div className="h-4 w-10 bg-slate-200 dark:bg-slate-800 rounded-md animate-shimmer" />
              </div>
              <div className="h-3.5 w-5/6 bg-slate-200/80 dark:bg-slate-800/80 rounded-md animate-shimmer" />
              <div className="h-3.5 w-1/2 bg-slate-200/80 dark:bg-slate-800/80 rounded-md animate-shimmer" />
              <div className="h-5 w-1/3 bg-slate-200 dark:bg-slate-800 rounded-md animate-shimmer pt-1" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4 w-full">
      <div className="h-5 w-1/3 bg-slate-200 dark:bg-slate-800 rounded-md animate-shimmer" />
      <div className="h-3.5 w-full bg-slate-200 dark:bg-slate-800 rounded-md animate-shimmer" />
      <div className="h-3.5 w-5/6 bg-slate-200 dark:bg-slate-800 rounded-md animate-shimmer" />
      <div className="h-3.5 w-4/5 bg-slate-200 dark:bg-slate-800 rounded-md animate-shimmer" />
    </div>
  );
}
