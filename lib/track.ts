'use client';

import type { TrackEvent } from './track-events';

/**
 * Records one visitor action for the admin. Fire-and-forget through
 * sendBeacon, so it survives the page unloading on an outbound click and never
 * delays anything. A reader who has asked not to be tracked is not.
 */
export function track(name: TrackEvent, props?: Record<string, string | number | boolean>) {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.globalPrivacyControl || nav.doNotTrack === '1') return;

  const payload = JSON.stringify({
    name,
    path: location.pathname,
    locale: location.pathname.split('/')[1] || null,
    referrer: document.referrer || null,
    props: props ?? null,
  });

  try {
    if (!nav.sendBeacon?.('/api/track', payload)) {
      void fetch('/api/track', { method: 'POST', body: payload, keepalive: true });
    }
  } catch {
    // Losing an analytics event is fine; breaking a click is not.
  }
}
