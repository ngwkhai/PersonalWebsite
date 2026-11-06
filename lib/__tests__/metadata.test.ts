import { describe, expect, it } from 'vitest';
import { localeAlternates } from '../metadata';
import { allProjects, projectLocales } from '../content';
import { locales } from '@/i18n/routing';
import sitemap from '@/app/sitemap';
import robots from '@/app/robots';

describe('localeAlternates', () => {
  it('canonicalises a page to itself, not to the homepage', () => {
    expect(localeAlternates('vi', '/projects').canonical).toBe('/vi/projects');
  });

  it('names every locale, plus x-default, for a page that exists in all of them', () => {
    expect(localeAlternates('en', '/colophon').languages).toEqual({
      en: '/en/colophon',
      vi: '/vi/colophon',
      fr: '/fr/colophon',
      'x-default': '/en/colophon',
    });
  });

  it('sends an untranslated locale to the English page it is showing', () => {
    const alternates = localeAlternates('fr', '/projects/x', ['en', 'vi']);
    expect(alternates.canonical).toBe('/en/projects/x');
    expect(alternates.languages).not.toHaveProperty('fr');
  });
});

describe('sitemap', () => {
  const entries = sitemap();
  const urls = entries.map((entry) => new URL(entry.url).pathname);

  it('lists no case study in a locale it is not written in', () => {
    for (const project of allProjects) {
      for (const locale of locales) {
        const listed = urls.includes(`/${locale}/projects/${project.slug}`);
        expect(listed).toBe(projectLocales(project.slug).includes(locale));
      }
    }
  });

  it('names only real translations as alternates', () => {
    for (const entry of entries) {
      const match = /\/projects\/([^/]+)$/.exec(entry.url);
      if (!match) continue;
      const named = Object.keys(entry.alternates?.languages ?? {});
      expect(named.sort()).toEqual([...projectLocales(match[1]!)].sort());
    }
  });

  it('leaves out the job matcher', () => {
    expect(urls.some((url) => url.endsWith('/match'))).toBe(false);
  });
});

describe('robots', () => {
  it('keeps the job matcher out of search in every locale', () => {
    const rules = [robots().rules].flat();
    const disallowed = rules.flatMap((rule) => [rule.disallow ?? []].flat());
    for (const locale of locales) expect(disallowed).toContain(`/${locale}/match`);
  });
});
