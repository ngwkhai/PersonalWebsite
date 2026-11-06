'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { Link } from '@/i18n/navigation';
import { openChat } from '@/lib/ui-events';
import { stripDiacritics, cn } from '@/lib/utils';

const DURATION = 1100;
const HOLD = 180;

/**
 * Splits the name for the animation. `targets` are the indices where the
 * accented name differs from its stripped form, and `words` group glyphs with
 * their absolute indices: each glyph needs its own element to animate, but a
 * run of inline-blocks breaks anywhere — the name would wrap as "Kh / ai".
 * Words are the unbreakable unit.
 */
function splitName(name: string) {
  const chars = Array.from(name);
  const targets = chars.reduce<number[]>((acc, char, index) => {
    if (stripDiacritics(char) !== char) acc.push(index);
    return acc;
  }, []);
  const words: { char: string; index: number }[][] = [[]];
  chars.forEach((char, index) => {
    if (char === ' ') words.push([]);
    else words.at(-1)!.push({ char, index });
  });
  return { targets, targetSet: new Set(targets), words };
}

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * The signature of the site.
 *
 * The name arrives stripped of its diacritics and restores itself, character by
 * character — which is the exact task of the Vietnamese diacritic restoration
 * project, performed by the page on its own author's name.
 *
 * Server output is always the correct spelling, so no-JS readers, crawlers and
 * screen readers never see the degraded state; the stripped frame is written in
 * a layout effect, before paint. Under prefers-reduced-motion nothing runs at
 * all.
 *
 * Only the Vietnamese spelling has diacritics to restore. English and French
 * readers get the name as they would write it, given names first, and the
 * animation finds nothing to do.
 */
export function Hero({ name, headline, bio }: { name: string; headline: string; bio: string }) {
  const t = useTranslations('hero');
  const split = bio.indexOf('. ') + 1;
  const lede = bio.slice(0, split);
  const rest = bio.slice(split).trim();
  const { targets, targetSet, words } = useMemo(() => splitName(name), [name]);
  const [restored, setRestored] = useState<Set<number>>(() => new Set(targets));
  const [flashing, setFlashing] = useState<Set<number>>(() => new Set());
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const play = useCallback(() => {
    if (targets.length === 0) return;
    clearTimers();
    setRestored(new Set());
    setFlashing(new Set());

    // Restore left to right but with jitter, so it reads as a model decoding
    // rather than a typewriter effect.
    const schedule = targets.map((index, position) => ({
      index,
      at: HOLD + (position / targets.length) * DURATION + Math.random() * 130,
    }));

    let last = 0;
    for (const { index, at } of schedule) {
      last = Math.max(last, at);
      timers.current.push(
        setTimeout(() => {
          setRestored((prev) => new Set(prev).add(index));
          setFlashing((prev) => new Set(prev).add(index));
          timers.current.push(
            setTimeout(() => {
              setFlashing((prev) => {
                const next = new Set(prev);
                next.delete(index);
                return next;
              });
            }, 520),
          );
        }, at),
      );
    }

    // Flagged on completion rather than on start: Strict Mode mounts, cleans up
    // and remounts, and a flag set up front would leave the second mount
    // showing a stripped name with no animation left to restore it.
    timers.current.push(setTimeout(() => sessionStorage.setItem('restored', '1'), last + 600));
  }, [targets]);

  useIsomorphicLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Once per tab. A signature that replays on every navigation is a tic.
    if (sessionStorage.getItem('restored') === '1') return;
    play();
    return clearTimers;
  }, [play]);

  return (
    // id="about" lives here now: the biography moved into the hero, so the
    // separate intro section it used to anchor no longer exists.
    <section id="about" className="shell scroll-mt-28 pt-28 pb-[var(--space-section)] sm:pt-36">
      <div className="rail-grid">
        {/* Below lg the rail stays empty, so the stacked hero aligns with every
            section below it. */}
        <div aria-hidden className="hidden md:block lg:hidden" />

        {/* From lg up the portrait takes the rail as well, so it starts at the
            page's left edge, in line with the header mark and the section
            labels below, instead of floating a rail's width in. Below lg it
            sits above the name. items-start so its top edge lines up with the
            top of the name, rather than floating below it. */}
        <div className="grid items-start gap-10 lg:col-span-2 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-14">
          <div className="min-w-0">
            <h1 className="font-display text-ink overflow-hidden text-[clamp(1.75rem,5.6vw,4.75rem)] leading-[0.95] whitespace-nowrap">
              {/* The accessible name is the real spelling; spans are visual only. */}
              <span className="sr-only">{name}</span>
              <span aria-hidden className="inline-flex gap-x-[0.28em] whitespace-nowrap">
                {words.map((word, wordIndex) => (
                  <span key={wordIndex} className="inline-flex whitespace-nowrap">
                    {word.map(({ char, index }) => {
                      const show =
                        !targetSet.has(index) || restored.has(index) ? char : stripDiacritics(char);
                      return (
                        <span
                          key={index}
                          className={cn(
                            'inline-block transition-colors duration-500',
                            flashing.has(index) && 'bg-[var(--flare-wash)]',
                          )}
                        >
                          {show}
                        </span>
                      );
                    })}
                  </span>
                ))}
              </span>
            </h1>

            {/* His own words, from the previous site. First sentence as a
                display lede — Fraunces is handsome and hard to read at
                paragraph length. */}
            <p className="font-display text-h3 text-ink mt-8 max-w-[46ch] leading-[1.3]">{lede}</p>
            <p className="measure text-ink-2 mt-6 text-[1.02rem] leading-[1.75]">{rest}</p>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link
                href="/projects"
                className="label border-ink !text-ink hover:bg-ink hover:!text-paper border px-4 py-2.5 transition-colors"
              >
                {t('cta')}
              </Link>
              <button
                type="button"
                onClick={() => openChat()}
                className="label border-rule hover:border-ink-3 hover:text-ink border px-4 py-2.5 transition-colors"
              >
                {t('ctaAsk')}
              </button>
            </div>
          </div>

          <figure className="bg-sunk relative order-first aspect-[4/5] w-40 overflow-hidden sm:w-52 lg:w-full">
            <Image
              src="/img/portrait.avif"
              alt={`${name} — ${headline}`}
              fill
              priority
              sizes="(max-width: 1024px) 13rem, 17rem"
              className="object-cover object-top"
            />
          </figure>
        </div>
      </div>
    </section>
  );
}
