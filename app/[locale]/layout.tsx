import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { routing, type AppLocale } from '@/i18n/routing';
import { SITE_URL } from '@/lib/site';
import { localeAlternates } from '@/lib/metadata';
import { displayName, profile } from '@/content/cv';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { SmoothScroll } from '@/components/motion/smooth-scroll';
import { LocaleScrollRestorer } from '@/components/motion/locale-scroll-restorer';
import { ThemeScript } from '@/components/theme-script';
import { CommandPalette } from '@/components/command-palette';
import { ChatDock } from '@/components/chat/chat-dock';
import { ChatFab } from '@/components/chat/chat-fab';
import { getProjects } from '@/lib/content';
import { JsonLd } from '@/components/json-ld';
import { fontVariables } from '@/lib/fonts';
import { Analytics } from '@vercel/analytics/next';
import { ActivityTracker } from '@/components/activity-tracker';
import '../globals.css';

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // The legacy site set maximum-scale=1 and user-scalable=no, blocking
  // pinch-zoom. Deliberately omitted here.
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f7f6f9' },
    { media: '(prefers-color-scheme: dark)', color: '#0e0d14' },
  ],
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const l = locale as AppLocale;
  const bio = profile.bio[l];
  const summary = bio.slice(0, bio.indexOf('. ') + 1);

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: `${displayName(l)} — ${profile.headline[l]}`,
      template: `%s — ${displayName(l)}`,
    },
    // His own first sentence, rather than a line written for him.
    description: summary,
    alternates: localeAlternates(locale, ''),
    openGraph: {
      type: 'website',
      locale: locale === 'vi' ? 'vi_VN' : locale === 'fr' ? 'fr_FR' : 'en_US',
      url: `/${locale}`,
      siteName: displayName(l),
      title: `${displayName(l)} — ${profile.headline[l]}`,
      // His own first sentence, rather than a line written for him.
      description: summary,
      images: [{ url: `/api/og?locale=${locale}`, width: 1200, height: 630, alt: displayName(l) }],
    },
    twitter: { card: 'summary_large_image' },
    robots: { index: true, follow: true },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: 'nav' });

  // The dock renders real project cards inline, so it needs the catalogue.
  const projects = getProjects(locale as AppLocale).map((project) => ({
    slug: project.slug,
    title: project.title,
    kicker: project.kicker,
    year: project.year,
    cover: project.cover,
    coverSquare: project.coverSquare,
    href: `/projects/${project.slug}`,
  }));

  return (
    <html lang={locale} suppressHydrationWarning className={fontVariables}>
      <head>
        <ThemeScript />
      </head>
      <body>
        <NextIntlClientProvider>
          <SmoothScroll />
          <LocaleScrollRestorer />
          <a
            href="#main"
            className="focus:bg-ink focus:text-paper sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-100 focus:px-4 focus:py-2"
          >
            {t('skipToContent')}
          </a>
          <SiteHeader />
          {/* Narrowed rather than covered when the chat dock opens. */}
          <div className="site-flow">
            <main id="main">{children}</main>
            <SiteFooter />
          </div>
          <CommandPalette projects={projects} />
          <ChatDock projects={projects} />
          <ChatFab />
          <JsonLd locale={locale as AppLocale} />
          <ActivityTracker />
          <Analytics />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
