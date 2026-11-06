import type { MetadataRoute } from 'next';
import { allProjects, allWriting, postLocales, projectLocales } from '@/lib/content';
import { locales, type AppLocale } from '@/i18n/routing';

import { SITE_URL } from '@/lib/site';

/**
 * Lists only pages whose text exists in the locale they are served under. A
 * locale that falls back to English canonicalises to /en (see lib/metadata.ts),
 * so listing it here, or naming it as an alternate, would contradict that.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const alternates = (path: string, available: readonly AppLocale[] = locales) => ({
    languages: Object.fromEntries(
      available.map((locale) => [locale, `${SITE_URL}/${locale}${path}`]),
    ),
  });

  const posts = allWriting.filter((post) => !post.draft);

  // /match is noindex and disallowed; /writing is left out until it has a post.
  const staticPaths = ['', '/projects', '/resume', '/colophon'];
  if (posts.length > 0) staticPaths.push('/writing');

  return [
    ...locales.flatMap((locale) =>
      staticPaths.map((path) => ({
        url: `${SITE_URL}/${locale}${path}`,
        lastModified: new Date(),
        changeFrequency: 'monthly' as const,
        priority: path === '' ? 1 : 0.7,
        alternates: alternates(path),
      })),
    ),
    ...allProjects.map((project) => ({
      url: `${SITE_URL}${project.permalink}`,
      lastModified: new Date(),
      changeFrequency: 'yearly' as const,
      priority: 0.8,
      alternates: alternates(`/projects/${project.slug}`, projectLocales(project.slug)),
    })),
    ...posts.map((post) => ({
      url: `${SITE_URL}${post.permalink}`,
      lastModified: new Date(post.date),
      changeFrequency: 'yearly' as const,
      priority: 0.6,
      alternates: alternates(`/writing/${post.slug}`, postLocales(post.slug)),
    })),
  ];
}
