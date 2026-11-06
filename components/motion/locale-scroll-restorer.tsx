'use client';

import { useLayoutEffect } from 'react';
import { useLocale } from 'next-intl';
import { usePathname } from '@/i18n/navigation';
import { restorePlace } from '@/lib/locale-scroll';

/**
 * Puts the reader back where they were after a language switch (see
 * lib/locale-scroll.ts). A layout effect, so the page is never painted at the
 * top first and then jumps.
 */
export function LocaleScrollRestorer() {
  const locale = useLocale();
  const pathname = usePathname();

  useLayoutEffect(() => {
    restorePlace(pathname);
  }, [locale, pathname]);

  return null;
}
