import type { Metadata, Viewport } from 'next';
import { ThemeScript } from '@/components/theme-script';
import { fontVariables } from '@/lib/fonts';
import '../globals.css';

/**
 * A root layout of its own: the admin shares the site's tokens and faces, but
 * none of its chrome — no header, chat dock, smooth scroll or locale.
 */
export const metadata: Metadata = {
  title: { default: 'Quản trị', template: '%s · Quản trị' },
  robots: { index: false, follow: false, nocache: true },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f7f6f9' },
    { media: '(prefers-color-scheme: dark)', color: '#0e0d14' },
  ],
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning className={fontVariables}>
      <head>
        <ThemeScript />
      </head>
      <body className="bg-paper text-ink min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
