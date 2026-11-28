import { createHmac } from 'node:crypto';

/**
 * Turns an IP address into a stable, opaque visitor id.
 *
 * Keyed, not a plain hash: there are only four billion IPv4 addresses, so an
 * unkeyed SHA-256 of one is reversed by brute force in minutes. Without the
 * secret the id is not computed at all — no visitor id is better than one that
 * can be reversed.
 */
export function hashVisitor(ip: string | null | undefined, secret = process.env.IP_HASH_SECRET) {
  if (!ip || ip === 'anonymous' || !secret) return null;
  return createHmac('sha256', secret).update(ip).digest('hex').slice(0, 16);
}

export type Device = 'mobile' | 'tablet' | 'desktop' | 'bot';

/** Coarse on purpose: the admin needs the split, not a fingerprint. */
export function deviceFrom(userAgent: string | null | undefined): Device | null {
  if (!userAgent) return null;
  if (/bot|crawler|spider|crawling|headless|lighthouse/i.test(userAgent)) return 'bot';
  if (/ipad|tablet|kindle|silk|playbook/i.test(userAgent)) return 'tablet';
  if (/mobi|iphone|ipod|android.*mobile|windows phone/i.test(userAgent)) return 'mobile';
  return 'desktop';
}

/** The referring site's hostname, or null for direct visits and self-referrals. */
export function referrerHost(referrer: string | null | undefined, ownHost?: string | null) {
  if (!referrer) return null;
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, '');
    if (ownHost && host === ownHost.replace(/^www\./, '')) return null;
    return host;
  } catch {
    return null;
  }
}
