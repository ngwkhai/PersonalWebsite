'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import type { Unseen } from '@/lib/admin/queries';

/**
 * Sections not built yet are listed but inert, so the shape of the admin is
 * visible ahead of time. A count beside a section is what arrived since you
 * last opened it.
 */
const ITEMS: { href: string; label: string; ready: boolean; badge?: keyof Unseen }[] = [
  { href: '/admin', label: 'Tổng quan', ready: true },
  { href: '/admin/chats', label: 'Hội thoại', ready: true, badge: 'chats' },
  { href: '/admin/matches', label: 'Phân tích JD', ready: true, badge: 'matches' },
  { href: '/admin/inbox', label: 'Hộp thư', ready: true, badge: 'inbox' },
  { href: '/admin/events', label: 'Hành vi', ready: true },
  { href: '/admin/insights', label: 'Insights', ready: true },
  { href: '/admin/export', label: 'Tải dữ liệu', ready: true },
  { href: '/admin/settings', label: 'Cài đặt', ready: true },
  { href: '/admin/system', label: 'Hệ thống', ready: true, badge: 'system' },
];

export function AdminNav({ unseen }: { unseen: Unseen }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Quản trị" className="overflow-x-auto px-3 pb-3 lg:px-3 lg:pb-0">
      <ul className="flex gap-1 lg:flex-col">
        {ITEMS.map((item) => {
          const active =
            item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
          if (!item.ready) {
            return (
              <li key={item.href}>
                <span className="text-ink-3 flex items-center justify-between gap-3 rounded-md px-3 py-2 text-sm whitespace-nowrap">
                  {item.label}
                  <span className="font-mono text-[0.625rem] tracking-wider uppercase">sắp có</span>
                </span>
              </li>
            );
          }
          // The section you are on has, by definition, been seen.
          const count = item.badge && !active ? unseen[item.badge] : 0;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'focus-visible:outline-indigo flex items-center justify-between gap-3 rounded-md px-3 py-2 text-sm whitespace-nowrap outline-offset-2 focus-visible:outline-2',
                  active
                    ? 'bg-raised text-ink font-semibold shadow-sm'
                    : 'text-ink-2 hover:bg-raised/60 hover:text-ink',
                )}
              >
                {item.label}
                {count > 0 && (
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-px font-mono text-[0.65rem] font-semibold',
                      item.badge === 'system'
                        ? 'bg-red-500/15 text-red-800 dark:text-red-300'
                        : 'bg-indigo/15 text-indigo',
                    )}
                  >
                    <span className="sr-only">mới: </span>
                    {count > 99 ? '99+' : count}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
