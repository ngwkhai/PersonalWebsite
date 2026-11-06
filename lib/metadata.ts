import type { Metadata } from 'next';
import { defaultLocale, locales, type AppLocale } from '@/i18n/routing';

/**
 * Canonical and hreflang for one page.
 *
 * Every page sets its own. Next merges metadata shallowly, so a page that sets
 * no `alternates` inherits the layout's — whose canonical is the homepage —
 * and tells a search engine it is a copy of the homepage.
 *
 * `available` names the locales the page's text actually exists in. A locale
 * that falls back to another's text is not a translation: it is left out of
 * hreflang and canonicalises to the default locale, whose words it is showing.
 */
export function localeAlternates(
  locale: string,
  path: string,
  available: readonly AppLocale[] = locales,
): NonNullable<Metadata['alternates']> {
  const own = available.includes(locale as AppLocale) ? locale : defaultLocale;
  const languages: Record<string, string> = Object.fromEntries(
    available.map((l) => [l, `/${l}${path}`]),
  );
  if (available.includes(defaultLocale)) languages['x-default'] = `/${defaultLocale}${path}`;
  return { canonical: `/${own}${path}`, languages };
}
