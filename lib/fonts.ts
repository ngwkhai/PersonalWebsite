import { Fraunces, Be_Vietnam_Pro, IBM_Plex_Mono } from 'next/font/google';

/**
 * The site's three faces, shared by both root layouts — the public site under
 * [locale] and the admin — so they load one set of files, not two.
 */
export const display = Fraunces({
  subsets: ['latin', 'latin-ext', 'vietnamese'],
  variable: '--font-fraunces',
  axes: ['SOFT', 'WONK', 'opsz'],
  display: 'swap',
});

export const sans = Be_Vietnam_Pro({
  subsets: ['latin', 'latin-ext', 'vietnamese'],
  variable: '--font-be-vietnam-pro',
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

export const mono = IBM_Plex_Mono({
  subsets: ['latin', 'latin-ext', 'vietnamese'],
  variable: '--font-plex-mono',
  weight: ['400', '500', '600'],
  display: 'swap',
});

export const fontVariables = `${display.variable} ${sans.variable} ${mono.variable}`;
