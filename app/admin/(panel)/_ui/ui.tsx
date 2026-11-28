import Link from 'next/link';
import { cn } from '@/lib/utils';
import { fmtCompact, fmtInt } from '@/lib/admin/format';

/** Shared building blocks for the admin pages. Server components throughout. */

export const microLabel =
  'text-ink-3 font-mono text-[length:var(--text-micro)] tracking-[0.14em] uppercase';

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl font-medium">{title}</h1>
        {description ? <p className="text-ink-2 mt-2 max-w-2xl text-sm">{description}</p> : null}
      </div>
      {actions}
    </header>
  );
}

export function Section({
  title,
  aside,
  children,
  className,
}: {
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const id = `s-${title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-')}`;
  return (
    <section aria-labelledby={id} className={cn('mt-10 min-w-0', className)}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 id={id} className={microLabel}>
          {title}
        </h2>
        {aside}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('border-rule bg-raised rounded-lg border', className)}>{children}</div>;
}

/**
 * A number and how it moved against the previous window of the same length.
 * Whether up is good decides the colour; the arrow and the sign say it too.
 */
export function StatTile({
  label,
  value,
  previous,
  format = fmtCompact,
  upIsGood = true,
  hint,
}: {
  label: string;
  value: number | null;
  previous?: number | null;
  format?: (value: number) => string;
  upIsGood?: boolean;
  hint?: string;
}) {
  let delta: React.ReactNode = null;
  if (value != null && previous != null) {
    const change = value - previous;
    const good = change === 0 ? null : change > 0 === upIsGood;
    const pct = previous > 0 ? Math.round((change / previous) * 100) : null;
    delta = (
      <span
        className={cn(
          'text-xs font-medium',
          good === null
            ? 'text-ink-3'
            : good
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-red-700 dark:text-red-400',
        )}
      >
        {change === 0 ? '— ' : change > 0 ? '▲ ' : '▼ '}
        {change > 0 ? '+' : change < 0 ? '−' : ''}
        {pct != null ? `${Math.abs(pct)}%` : format(Math.abs(change))}
        <span className="text-ink-3 font-normal"> so với kỳ trước</span>
      </span>
    );
  }
  return (
    <Card className="p-4">
      <p className="text-ink-2 text-sm">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value == null ? '—' : format(value)}</p>
      <p className="mt-1 min-h-4">{delta ?? <span className="text-ink-3 text-xs">{hint}</span>}</p>
    </Card>
  );
}

/**
 * Horizontal bars for a ranked breakdown. One hue: the bars encode magnitude
 * only, and the label and number beside each carry everything else, so the
 * list reads as a table too.
 */
export function BarList({
  rows,
  empty = 'Chưa có dữ liệu.',
}: {
  rows: { label: string; value: number; href?: string; hint?: string }[];
  empty?: string;
}) {
  if (rows.length === 0) return <p className="text-ink-3 px-4 py-6 text-sm">{empty}</p>;
  const max = Math.max(...rows.map((row) => row.value), 1);
  return (
    <ul className="space-y-1 p-2">
      {rows.map((row, index) => {
        const label = row.href ? (
          <Link href={row.href} className="hover:underline">
            {row.label}
          </Link>
        ) : (
          row.label
        );
        return (
          <li
            key={`${row.label}-${index}`}
            className="relative flex items-center gap-3 px-2 py-1.5 text-sm"
            title={`${row.label}: ${fmtInt(row.value)}${row.hint ? ` · ${row.hint}` : ''}`}
          >
            <span
              aria-hidden
              className="bg-teal/15 absolute inset-y-0.5 left-0 rounded-r"
              style={{ width: `${(row.value / max) * 100}%` }}
            />
            <span className="relative min-w-0 flex-1 truncate">{label}</span>
            <span className="text-ink-2 relative font-mono text-xs tabular-nums">
              {fmtInt(row.value)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

type Tone = 'neutral' | 'good' | 'warn' | 'bad' | 'info';

const TONES: Record<Tone, string> = {
  neutral: 'bg-sunk text-ink-2',
  good: 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300',
  warn: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
  bad: 'bg-red-500/12 text-red-800 dark:text-red-300',
  info: 'bg-indigo/12 text-indigo',
};

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded px-1.5 py-0.5 text-[0.7rem] font-medium whitespace-nowrap',
        TONES[tone],
      )}
    >
      {children}
    </span>
  );
}

const STATUS: Record<string, { label: string; tone: Tone }> = {
  ok: { label: 'OK', tone: 'good' },
  error: { label: 'Lỗi', tone: 'bad' },
  rate: { label: 'Rate limit', tone: 'warn' },
  budget: { label: 'Hết ngân sách', tone: 'warn' },
  too_long: { label: 'Quá dài', tone: 'warn' },
  no_evidence: { label: 'Không có bằng chứng', tone: 'neutral' },
};

export const statusLabel = (status: string) => STATUS[status]?.label ?? status;

export function StatusBadge({ status }: { status: string }) {
  const entry = STATUS[status] ?? { label: status, tone: 'neutral' as const };
  return <Badge tone={entry.tone}>{entry.label}</Badge>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <Card className="text-ink-2 px-5 py-10 text-center text-sm">
      <p>{children}</p>
    </Card>
  );
}

export function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="border-rule bg-sunk text-ink-2 rounded-lg border border-dashed px-4 py-3 text-sm">
      {children}
    </div>
  );
}

/** Builds a URL to the same page with some query parameters changed. */
export function withParams(
  base: string,
  current: Record<string, string | undefined>,
  changes: Record<string, string | undefined>,
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...current, ...changes })) {
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}

export function Tabs({
  items,
}: {
  items: { href: string; label: string; active: boolean; count?: number }[];
}) {
  return (
    <nav className="border-rule bg-sunk inline-flex flex-wrap gap-1 rounded-lg border p-1 text-sm">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? 'page' : undefined}
          className={cn(
            'rounded-md px-3 py-1.5 whitespace-nowrap',
            item.active ? 'bg-raised text-ink font-medium shadow-sm' : 'text-ink-2 hover:text-ink',
          )}
        >
          {item.label}
          {item.count != null ? (
            <span className="text-ink-3 ml-1.5 font-mono text-xs">{item.count}</span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}

export function Pagination({
  page,
  total,
  pageSize,
  href,
}: {
  page: number;
  total: number;
  pageSize: number;
  href: (page: number) => string;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const link = 'border-rule rounded-md border px-3 py-1.5 text-sm';
  return (
    <nav aria-label="Phân trang" className="mt-4 flex items-center justify-between gap-4">
      <p className="text-ink-3 text-sm">
        Trang {page} / {pages} · {fmtInt(total)} mục
      </p>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link href={href(page - 1)} className={cn(link, 'hover:bg-raised')}>
            ← Trước
          </Link>
        ) : (
          <span className={cn(link, 'text-ink-3 opacity-50')}>← Trước</span>
        )}
        {page < pages ? (
          <Link href={href(page + 1)} className={cn(link, 'hover:bg-raised')}>
            Sau →
          </Link>
        ) : (
          <span className={cn(link, 'text-ink-3 opacity-50')}>Sau →</span>
        )}
      </div>
    </nav>
  );
}

export const pageFrom = (value: string | string[] | undefined) => {
  const page = Number(typeof value === 'string' ? value : 1);
  return Number.isInteger(page) && page > 0 && page < 10_000 ? page : 1;
};

export const one = (value: string | string[] | undefined) =>
  typeof value === 'string' && value.length > 0 ? value : undefined;
