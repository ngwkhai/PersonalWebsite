'use client';

/**
 * Keeps the reader's place across a language switch.
 *
 * A pixel offset is not enough: Vietnamese and French run longer than
 * English, so the same scrollY lands in a different paragraph. Every locale
 * renders the same components over the same data, though, so the n-th block
 * element in <main> is the same thing in each. The switch remembers which
 * block sits under the header and how far into it the reader was; the new
 * page puts that block back in the same spot.
 */

const KEY = 'locale-switch-scroll';
/** Just below the pinned header: what the reader is actually looking at. */
const PROBE = 120;
const BLOCKS = 'h1, h2, h3, h4, p, li, dt, dd, figure, pre, table, img';
/** A remembered place is only for the navigation that follows it. */
const MAX_AGE_MS = 10_000;

interface Place {
  path: string;
  index: number;
  tag: string;
  /** How far into the block the probe line was, as a share of its height. */
  into: number;
  /** Fallback when the block cannot be found: share of the scrollable height. */
  ratio: number;
  at: number;
}

function blocks(): HTMLElement[] {
  const main = document.getElementById('main') ?? document.body;
  return Array.from(main.querySelectorAll<HTMLElement>(BLOCKS));
}

function scrollable() {
  return Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
}

/** Call just before switching locale. `path` is the pathname without a locale. */
export function rememberPlace(path: string) {
  try {
    const all = blocks();
    let index = -1;
    let into = 0;
    // The deepest block under the probe line, or failing that the first
    // block below it (the probe fell in a gap between two).
    for (let i = 0; i < all.length; i++) {
      const rect = all[i]!.getBoundingClientRect();
      if (rect.height === 0) continue;
      if (rect.top <= PROBE && rect.bottom > PROBE) {
        index = i;
        into = (PROBE - rect.top) / rect.height;
      } else if (index === -1 && rect.top > PROBE) {
        index = i;
        into = 0;
        break;
      }
    }
    const place: Place = {
      path,
      index,
      tag: index >= 0 ? all[index]!.tagName : '',
      into,
      ratio: window.scrollY / scrollable(),
      at: Date.now(),
    };
    sessionStorage.setItem(KEY, JSON.stringify(place));
  } catch {
    // Storage can be unavailable (private mode, blocked site data). The
    // switch still works; it just starts at the top.
  }
}

/** Call once the page in the new locale has rendered. */
export function restorePlace(path: string) {
  let place: Place | null = null;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return;
    sessionStorage.removeItem(KEY);
    place = JSON.parse(raw) as Place;
  } catch {
    return;
  }
  if (!place || place.path !== path || Date.now() - place.at > MAX_AGE_MS) return;
  if (place.index === -1 && place.ratio === 0) return;

  const saved = place;
  const apply = () => {
    const block = saved.index >= 0 ? blocks()[saved.index] : undefined;
    let top: number;
    if (block && block.tagName === saved.tag) {
      const rect = block.getBoundingClientRect();
      top = window.scrollY + rect.top + saved.into * rect.height - PROBE;
    } else {
      top = saved.ratio * scrollable();
    }
    window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
  };
  apply();
  // Once more after the next paint, when late layout (fonts, images with
  // reserved boxes) has settled.
  requestAnimationFrame(() => requestAnimationFrame(apply));
}
