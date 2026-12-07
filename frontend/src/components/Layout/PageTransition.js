"use client";

import React from 'react';
import { usePathname } from 'next/navigation';

/**
 * Provides a subtle, GPU-accelerated entrance transition on route navigation.
 */
export default function PageTransition({ children }) {
  const pathname = usePathname();

  return (
    <main key={pathname} className="flex-grow w-full animate-page-enter">
      {children}
    </main>
  );
}
