import type { MetadataRoute } from 'next';

import { locales } from '@/i18n/routing';
import { SITE_URL } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // /match echoes visitor-pasted job descriptions; the API routes are
        // metered and have nothing to index. Built from the locale list, so a
        // new locale cannot leave its matcher open again.
        disallow: ['/api/', ...locales.map((locale) => `/${locale}/match`)],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
