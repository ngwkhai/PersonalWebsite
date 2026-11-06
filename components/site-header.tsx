'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { Menu, X, Search } from 'lucide-react';
import { Link, usePathname } from '@/i18n/navigation';
import { ThemeToggle } from './theme-toggle';
import { LanguageToggle } from './language-toggle';
import { cn } from '@/lib/utils';
import { openChat, openPalette } from '@/lib/ui-events';
import { SECTION_IDS } from '@/lib/sections';
import { displayName } from '@/content/cv';
import type { AppLocale } from '@/i18n/routing';
import { useScrollSpy } from '@/lib/use-scrollspy';
import { useScrollLock } from '@/lib/scroll-lock';

export function SiteHeader() {
  const t = useTranslations('nav');
  const locale = useLocale() as AppLocale;
  const tp = useTranslations('palette');
  const pathname = usePathname();
  const [lifted, setLifted] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);

  const onHome = pathname === '/';
  const { active } = useScrollSpy(onHome ? SECTION_IDS : []);

  useEffect(() => {
    const onScroll = () => setLifted(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Lenis owns the wheel, so the page behind the drawer is paused through it;
  // touch scrolling is native, so the body is held as well.
  useScrollLock(mobileMenuOpen);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const drawer = drawerRef.current;
    const opener = menuButtonRef.current;
    document.body.style.overflow = 'hidden';
    drawer?.querySelector<HTMLElement>('button')?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
      // The drawer is modal, so Tab cycles inside it rather than into the page.
      if (e.key !== 'Tab' || !drawer) return;
      const focusable = drawer.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
      opener?.focus({ preventScroll: true });
    };
  }, [mobileMenuOpen]);

  // Primary core sections shown directly in header on desktop
  const primaryDesktopItems = [
    {
      href: onHome ? '#projects' : '/#projects',
      label: t('projects'),
      current: onHome && active === 'projects',
      id: 'projects',
    },
    {
      href: onHome ? '#experience' : '/#experience',
      label: t('experience'),
      current: onHome && active === 'experience',
      id: 'experience',
    },
    {
      href: onHome ? '#writing' : '/#writing',
      label: t('writing'),
      current: onHome && active === 'writing',
      id: 'writing',
    },
    {
      href: '/resume',
      label: t('resume'),
      current: pathname.startsWith('/resume') || (onHome && active === 'resume'),
      id: 'resume',
    },
    {
      href: onHome ? '#contact' : '/#contact',
      label: t('contact'),
      current: onHome && active === 'contact',
      id: 'contact',
    },
  ];

  // Secondary sections accessible via 3-bar sidebar drawer
  const secondaryItems = [
    {
      href: onHome ? '#education' : '/#education',
      label: t('education'),
      current: onHome && active === 'education',
      id: 'education',
    },
    {
      href: onHome ? '#skills' : '/#skills',
      label: t('skills'),
      current: onHome && active === 'skills',
      id: 'skills',
    },
    {
      href: onHome ? '#achievements' : '/#achievements',
      label: t('achievements'),
      current: onHome && active === 'achievements',
      id: 'achievements',
    },
    {
      href: '/match',
      label: t('match'),
      current: pathname.startsWith('/match'),
      id: 'match',
    },
  ];

  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <>
      <header
        className={cn(
          'site-header fixed inset-x-0 top-0 z-50 w-full max-w-[100vw] overflow-x-clip transition-[colors,right] duration-300',
          lifted && 'border-rule bg-paper/90 border-b shadow-xs backdrop-blur-xl',
        )}
      >
        <nav className="shell min-w-0">
          <div className="flex h-14 min-w-0 items-center justify-between gap-3 sm:gap-4 lg:gap-6">
            {/* Mark / Brand avatar */}
            <Link
              href="/"
              aria-label={displayName(locale)}
              className="group flex shrink-0 items-center gap-2.5 whitespace-nowrap"
            >
              <span className="border-rule group-hover:border-ink-3 bg-sunk relative block size-9 overflow-hidden rounded-full border transition-colors">
                <Image
                  src="/img/avatar.avif"
                  alt=""
                  fill
                  priority
                  sizes="36px"
                  className="object-cover"
                />
              </span>
              <span className="label !text-ink font-medium !tracking-[0.2em]">NGWKHAI</span>
            </Link>

            {/* Desktop Navigation Links: strictly single-line, primary core sections only */}
            <ul className="label hidden shrink-0 items-center gap-3.5 whitespace-nowrap lg:flex xl:gap-5">
              {primaryDesktopItems.map((item) => (
                <li key={item.href} className="shrink-0">
                  <NavItem {...item} />
                </li>
              ))}
            </ul>

            {/* Actions */}
            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={openPalette}
                aria-label={tp('open')}
                className="label border-rule hover:border-ink-3 hover:text-ink hidden border px-2.5 py-1 whitespace-nowrap transition-colors sm:block"
              >
                {tp('open')}
                <kbd className="text-ink-3 ml-2 font-sans text-[0.65rem]">⌘K</kbd>
              </button>

              <button
                type="button"
                onClick={() => openChat()}
                className="label bg-ink !text-paper shrink-0 px-3 py-1.5 whitespace-nowrap transition-opacity hover:opacity-85"
              >
                {t('ask')}
              </button>

              <div className="hidden sm:block">
                <LanguageToggle />
              </div>
              <div className="hidden sm:block">
                <ThemeToggle />
              </div>

              {/* 3-bar hamburger toggle button */}
              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label={mobileMenuOpen ? t('close') : t('menu')}
                aria-expanded={mobileMenuOpen}
                className="label border-rule hover:border-ink-3 hover:text-ink flex size-9 shrink-0 items-center justify-center border p-1.5 transition-colors"
              >
                {mobileMenuOpen ? (
                  <X size={18} strokeWidth={2} aria-hidden />
                ) : (
                  <Menu size={18} strokeWidth={2} aria-hidden />
                )}
              </button>
            </div>
          </div>
        </nav>
      </header>

      {/* Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-60" role="dialog" aria-modal="true" aria-label={t('menu')}>
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity duration-300"
            onClick={closeMobileMenu}
            aria-hidden="true"
          />

          {/* Drawer container */}
          <aside
            ref={drawerRef}
            className="border-rule bg-paper fixed inset-y-0 right-0 z-60 flex w-[280px] max-w-[85vw] flex-col border-l shadow-2xl transition-transform duration-300 ease-out"
          >
            {/* Drawer Header */}
            <div className="border-rule flex h-14 items-center justify-between border-b px-5">
              <span className="label !text-ink font-medium !tracking-[0.16em]">{t('menu')}</span>
              <button
                type="button"
                onClick={closeMobileMenu}
                aria-label={t('close')}
                className="text-ink-3 hover:text-ink -m-1 p-1 transition-colors"
              >
                <X size={18} strokeWidth={2} aria-hidden />
              </button>
            </div>

            {/* Navigation links */}
            <div data-lenis-prevent className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
              <div>
                <span className="label !text-ink-3 mb-2.5 block text-[0.65rem] font-medium tracking-wider">
                  {t('mainSections')}
                </span>
                <ul>
                  {primaryDesktopItems.map((item) => (
                    <li key={item.href}>
                      <SidebarNavItem {...item} onClick={closeMobileMenu} />
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border-rule border-t pt-4">
                <span className="label !text-ink-3 mb-2.5 block text-[0.65rem] font-medium tracking-wider">
                  {t('moreSections')}
                </span>
                <ul>
                  {secondaryItems.map((item) => (
                    <li key={item.href}>
                      <SidebarNavItem {...item} onClick={closeMobileMenu} />
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Drawer Footer Utilities */}
            <div className="border-rule bg-sunk/30 space-y-4 border-t px-5 py-5">
              <div className="flex items-center justify-between">
                <span className="label !text-ink-3 text-xs">{t('preferences')}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <LanguageToggle className="w-full" side="top" />
                <ThemeToggle />
              </div>
              <button
                type="button"
                onClick={() => {
                  closeMobileMenu();
                  openPalette();
                }}
                className="label border-rule hover:border-ink-3 hover:text-ink flex w-full items-center justify-center gap-2 border px-3 py-2 text-xs transition-colors"
              >
                <Search size={14} aria-hidden />
                <span>{tp('open')}</span>
                <kbd className="text-ink-3 font-sans text-[0.65rem]">⌘K</kbd>
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

function NavItem({ href, label, current }: { href: string; label: string; current: boolean }) {
  const className = cn(
    'transition-colors hover:text-ink whitespace-nowrap block py-1',
    current && 'flare text-ink font-medium',
  );

  return href.startsWith('#') ? (
    <a href={href} aria-current={current ? 'true' : undefined} className={className}>
      {label}
    </a>
  ) : (
    <Link href={href} aria-current={current ? 'page' : undefined} className={className}>
      {label}
    </Link>
  );
}

function SidebarNavItem({
  href,
  label,
  current,
  onClick,
}: {
  href: string;
  label: string;
  current: boolean;
  onClick: () => void;
}) {
  const className = cn(
    'label block w-full py-2.5 text-sm tracking-wide transition-colors',
    current ? 'text-ink font-semibold' : 'text-ink-2 hover:text-ink',
  );

  return href.startsWith('#') ? (
    <a
      href={href}
      aria-current={current ? 'true' : undefined}
      className={className}
      onClick={onClick}
    >
      {label}
    </a>
  ) : (
    <Link
      href={href}
      aria-current={current ? 'page' : undefined}
      className={className}
      onClick={onClick}
    >
      {label}
    </Link>
  );
}
