'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { track } from '@/lib/track';

/**
 * Records the handful of actions the admin cares about, from one listener
 * rather than an onClick on every link: CV downloads, links out of the site,
 * case studies opened, and switching language.
 */
export function ActivityTracker() {
  const pathname = usePathname();
  const previous = useRef<string | null>(null);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.('a[href]');
      if (!(link instanceof HTMLAnchorElement)) return;
      let url: URL;
      try {
        url = new URL(link.href, location.href);
      } catch {
        return;
      }
      if (url.pathname.toLowerCase().endsWith('.pdf')) {
        track('cv_download', { file: url.pathname.split('/').pop() ?? url.pathname });
      } else if (url.host !== location.host && url.protocol.startsWith('http')) {
        track('outbound', { host: url.hostname.replace(/^www\./, '') });
      }
    };
    document.addEventListener('click', onClick, { capture: true });
    return () => document.removeEventListener('click', onClick, { capture: true });
  }, []);

  useEffect(() => {
    const [, locale, section, slug] = pathname.split('/');
    const [, before] = previous.current?.split('/') ?? [];
    if (before && locale && before !== locale) track('locale_switch', { from: before, to: locale });
    if (section === 'projects' && slug) track('project_open', { slug });
    previous.current = pathname;
  }, [pathname]);

  return null;
}
