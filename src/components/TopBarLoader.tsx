"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

type LoaderScope = 'all' | 'dashboard' | 'non-dashboard';

export function TopBarLoader({ scope = 'all' }: { scope?: LoaderScope }) {
  const pathname = usePathname();
  const [pendingUrl, setPendingUrl] = useState<string | null>(null);
  const resetTimer = useRef<number | null>(null);

  const currentUrl = useMemo(() => pathname, [pathname]);

  const shouldRender =
    scope === 'all' ||
    (scope === 'dashboard' ? pathname.startsWith('/dashboard') : !pathname.startsWith('/dashboard'));

  const isLoading = pendingUrl !== null && pendingUrl !== currentUrl;

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest('a');
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return;
      const nextUrl = new URL(href, window.location.href);
      if (nextUrl.origin !== window.location.origin) return;
      const nextPath = nextUrl.pathname;
      if (nextPath === pathname) return;
      setPendingUrl(nextPath);
      if (resetTimer.current) window.clearTimeout(resetTimer.current);
      resetTimer.current = window.setTimeout(() => setPendingUrl(null), 2000);
    };

    const handlePopState = () => {
      const nextPath = window.location.pathname;
      setPendingUrl(nextPath);
      if (resetTimer.current) window.clearTimeout(resetTimer.current);
      resetTimer.current = window.setTimeout(() => setPendingUrl(null), 2000);
    };

    document.addEventListener('click', handleClick);
    window.addEventListener('popstate', handlePopState);

    return () => {
      document.removeEventListener('click', handleClick);
      window.removeEventListener('popstate', handlePopState);
      if (resetTimer.current) window.clearTimeout(resetTimer.current);
    };
  }, [pathname]);

  if (!shouldRender) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-[60] pointer-events-none">
      <div className={`h-1 bg-linear-to-r from-primary via-indigo-500 to-primary transition-opacity ${isLoading ? 'opacity-100' : 'opacity-0'}`}>
        <div className={`h-full w-1/3 bg-white/30 ${isLoading ? 'animate-progress-indeterminate' : ''}`} />
      </div>
    </div>
  );
}
