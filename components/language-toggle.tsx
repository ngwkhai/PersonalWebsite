'use client';

import { useEffect, useRef, useState, useTransition, type PointerEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ChevronDown, Check, Globe } from 'lucide-react';
import { usePathname, useRouter } from '@/i18n/navigation';
import { type AppLocale } from '@/i18n/routing';
import { cn } from '@/lib/utils';
import { rememberPlace } from '@/lib/locale-scroll';

interface LangOption {
  locale: AppLocale;
  label: string;
  flag: string;
  code: string;
}

export const LANGUAGES: readonly LangOption[] = [
  { locale: 'vi', label: 'Tiếng Việt', flag: '🇻🇳', code: 'VI' },
  { locale: 'en', label: 'English', flag: '🇬🇧', code: 'EN' },
  { locale: 'fr', label: 'Français', flag: '🇫🇷', code: 'FR' },
];

export function LanguageToggle({
  className,
  side = 'bottom',
}: {
  className?: string;
  /** Which way the menu opens. 'top' where the toggle sits at the foot of the screen. */
  side?: 'top' | 'bottom';
}) {
  const t = useTranslations('language');
  const active = useLocale() as AppLocale;
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Set while a hover, not a click, is what opened the menu. */
  const openedByHover = useRef(false);

  const activeLang = LANGUAGES.find((l) => l.locale === active) ?? LANGUAGES[0]!;

  // Hover opens the menu for a mouse only. A tap fires the same enter event
  // just before its click, so opening on it let the click close the menu again.
  const handlePointerEnter = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
    if (!open) openedByHover.current = true;
    setOpen(true);
  };

  const handlePointerLeave = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    closeTimer.current = setTimeout(() => {
      openedByHover.current = false;
      setOpen(false);
    }, 180);
  };

  const handleClick = () => {
    // The hover already opened it; the click that usually follows must not
    // close it under the pointer.
    if (openedByHover.current) {
      openedByHover.current = false;
      return;
    }
    setOpen((prev) => !prev);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      if (closeTimer.current) clearTimeout(closeTimer.current);
    };
  }, []);

  const selectLocale = (locale: AppLocale) => {
    openedByHover.current = false;
    setOpen(false);
    if (locale === active) return;
    // Stay on the same page and in the same place: the new locale's page
    // restores the reader's position (components/motion/locale-scroll-restorer).
    rememberPlace(pathname);
    startTransition(() => {
      router.replace(pathname, { locale, scroll: false });
    });
  };

  return (
    <div
      ref={containerRef}
      className={cn('relative inline-block text-left', className)}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
    >
      <button
        type="button"
        disabled={pending}
        onClick={handleClick}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={t('toggle')}
        className={cn(
          'label border-rule hover:border-ink-3 hover:text-ink flex items-center gap-1.5 border px-2 py-1 transition-colors select-none',
          open && 'border-ink-3 text-ink bg-sunk/50',
          pending && 'cursor-wait opacity-60',
        )}
      >
        <Globe size={13} className="text-ink-3" aria-hidden />
        <span className="text-ink font-mono text-xs">{activeLang.code}</span>
        <ChevronDown
          size={12}
          className={cn('text-ink-3 transition-transform duration-200', open && 'rotate-180')}
          aria-hidden
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-orientation="vertical"
          aria-label={t('toggle')}
          className={cn(
            'border-rule bg-paper/95 text-ink absolute right-0 z-60 min-w-[148px] overflow-hidden border p-1 shadow-lg backdrop-blur-xl',
            side === 'top' ? 'bottom-full mb-1' : 'top-full mt-1',
          )}
        >
          {LANGUAGES.map((lang) => {
            const isSelected = lang.locale === active;
            return (
              <button
                key={lang.locale}
                type="button"
                role="menuitem"
                disabled={pending}
                onClick={() => selectLocale(lang.locale)}
                className={cn(
                  'group flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs transition-colors select-none',
                  isSelected
                    ? 'bg-sunk text-ink font-medium'
                    : 'text-ink-2 hover:bg-sunk/60 hover:text-ink',
                )}
              >
                <span className="flex items-center gap-2">
                  <span className="text-sm leading-none" aria-hidden>
                    {lang.flag}
                  </span>
                  <span>{lang.label}</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="text-ink-3 font-mono text-[0.68rem]">{lang.code}</span>
                  {isSelected && <Check size={12} className="text-teal shrink-0" aria-hidden />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
