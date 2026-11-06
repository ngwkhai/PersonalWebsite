import { projects as allProjects, writing as allWriting } from '#content';
import type { AppLocale } from '@/i18n/routing';

import { routing } from '@/i18n/routing';

export type Project = (typeof allProjects)[number];
export type Post = (typeof allWriting)[number];

const byOrder = (a: Project, b: Project) => a.order - b.order;

export function getProjects(locale: AppLocale): Project[] {
  const match = allProjects.filter((p) => p.locale === locale).sort(byOrder);
  if (match.length > 0) return match;
  return allProjects.filter((p) => p.locale === 'en').sort(byOrder);
}

export function getFeaturedProjects(locale: AppLocale): Project[] {
  return getProjects(locale).filter((p) => p.featured);
}

/**
 * Deployed products first, then the research. The two are shown apart because
 * they are proved differently: one by a link that works, the other by a number.
 */
export function groupProjects(projects: Project[]): { live: Project[]; research: Project[] } {
  return {
    live: projects.filter((p) => p.live),
    research: projects.filter((p) => !p.live),
  };
}

export function getProject(locale: AppLocale, slug: string): Project | undefined {
  return (
    allProjects.find((p) => p.locale === locale && p.slug === slug) ??
    allProjects.find((p) => p.locale === 'en' && p.slug === slug)
  );
}

/** Every slug in every locale — used by generateStaticParams. */
export function allProjectParams(): { locale: AppLocale; slug: string }[] {
  const slugs = [...new Set(allProjects.map((p) => p.slug))];
  return routing.locales.flatMap((locale) => slugs.map((slug) => ({ locale, slug })));
}

/** Wraps around, so the last case study still offers somewhere to go next. */
export function getNextProject(locale: AppLocale, slug: string): Project | undefined {
  const list = getProjects(locale);
  const index = list.findIndex((p) => p.slug === slug);
  if (index === -1) return undefined;
  return list[(index + 1) % list.length];
}

export function getPosts(locale: AppLocale): Post[] {
  const match = allWriting
    .filter((p) => p.locale === locale && !p.draft)
    .sort((a, b) => b.date.localeCompare(a.date));
  if (match.length > 0) return match;
  return allWriting
    .filter((p) => p.locale === 'en' && !p.draft)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function getPost(locale: AppLocale, slug: string): Post | undefined {
  return (
    allWriting.find((p) => p.locale === locale && p.slug === slug) ??
    allWriting.find((p) => p.locale === 'en' && p.slug === slug)
  );
}

/**
 * The locales a project is written in. A locale missing here still serves the
 * page, in English — so it is not a translation for hreflang or the sitemap.
 */
export function projectLocales(slug: string): AppLocale[] {
  return routing.locales.filter((locale) =>
    allProjects.some((p) => p.slug === slug && p.locale === locale),
  );
}

/** The locales a published post is written in. */
export function postLocales(slug: string): AppLocale[] {
  return routing.locales.filter((locale) =>
    allWriting.some((p) => p.slug === slug && p.locale === locale && !p.draft),
  );
}

/** Every locale's content, for the knowledge index and the sitemap. */
export { allProjects, allWriting };
