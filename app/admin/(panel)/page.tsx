import type { Metadata } from 'next';
import Link from 'next/link';
import {
  analyticsConfigured,
  visitsBy,
  visitsByDay,
  visitsTotal,
  type Dimension,
  type Result,
  type Visits,
} from '@/lib/admin/analytics';
import {
  activityByDay,
  activityTotals,
  recentActivity,
  unseenCounts,
  type Activity,
} from '@/lib/admin/queries';
import { getSeen } from '@/lib/admin/seen';
import {
  countryName,
  daysBetween,
  DEVICE,
  fmtInt,
  fmtRelative,
  fmtUsd,
  rangeFrom,
} from '@/lib/admin/format';
import { spendToday } from '@/lib/rate-limit';
import { cn } from '@/lib/utils';
import { TrendChart } from './_ui/trend-chart';
import { BarList, Card, Notice, PageHeader, Section, StatTile, statusLabel, Tabs } from './_ui/ui';

export const metadata: Metadata = { title: 'Tổng quan' };

const KIND: Record<Activity['kind'], { label: string; href: (id: string) => string }> = {
  chat: { label: 'Hội thoại', href: (id) => `/admin/chats/${encodeURIComponent(id)}` },
  match: { label: 'Phân tích JD', href: (id) => `/admin/matches/${id}` },
  contact: { label: 'Tin nhắn', href: () => '/admin/inbox' },
};

const BREAKDOWNS: { dimension: Dimension; title: string; label: (key: string | null) => string }[] =
  [
    { dimension: 'requestPath', title: 'Trang xem nhiều', label: (key) => key ?? '(khác)' },
    {
      dimension: 'referrerHostname',
      title: 'Nguồn truy cập',
      label: (key) => key || 'Truy cập trực tiếp',
    },
    { dimension: 'country', title: 'Quốc gia', label: (key) => countryName(key) },
    {
      dimension: 'deviceType',
      title: 'Thiết bị',
      label: (key) => (key ? (DEVICE[key.toLowerCase()] ?? key) : 'Không rõ'),
    },
  ];

function analyticsMessage(result: Result<unknown>) {
  if (result.ok) return null;
  return result.reason === 'unconfigured' ? (
    <>
      Chưa kết nối Vercel Web Analytics. Đặt <code className="font-mono">VERCEL_TOKEN</code> và{' '}
      <code className="font-mono">VERCEL_PROJECT_ID</code> để xem lượng truy cập tại đây.
    </>
  ) : (
    <>Không đọc được Vercel Analytics: {result.message}</>
  );
}

export default async function OverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const range = rangeFrom((await searchParams).range);
  const configured = analyticsConfigured();

  const [totals, previous, byDay, recent, unseen, spend, visits, visitsPrev, trend, breakdowns] =
    await Promise.all([
      activityTotals(range.since, range.until),
      activityTotals(range.prevSince, range.prevUntil),
      activityByDay(range.since, range.until),
      recentActivity(8),
      getSeen().then(unseenCounts),
      spendToday().catch(() => null),
      visitsTotal(range.since, range.until),
      // Hobby keeps a month, so the window before a 30-day one is not there.
      range.days === 7
        ? visitsTotal(range.prevSince, range.prevUntil)
        : Promise.resolve<Result<Visits>>({ ok: false, reason: 'unconfigured' }),
      visitsByDay(range.since, range.until),
      Promise.all(BREAKDOWNS.map((b) => visitsBy(b.dimension, range.since, range.until))),
    ]);

  const days = daysBetween(range.since, range.until);
  const trendByDay = new Map(trend.ok ? trend.data.map((row) => [row.day, row]) : []);
  const activity = new Map(byDay.map((row) => [row.day, row]));
  const newTotal = unseen.chats + unseen.matches + unseen.inbox + unseen.system;
  const share = spend && spend.budget > 0 ? Math.min(1, spend.spent / spend.budget) : 0;

  return (
    <div className="max-w-6xl">
      <PageHeader
        title="Tổng quan"
        description={`${range.days} ngày gần nhất, tính theo ngày UTC, gồm cả hôm nay.`}
        actions={
          <Tabs
            items={[7, 30].map((d) => ({
              href: d === 7 ? '/admin' : '/admin?range=30',
              label: `${d} ngày`,
              active: range.days === d,
            }))}
          />
        }
      />

      {newTotal > 0 && (
        <div className="border-indigo/30 bg-indigo/5 mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border px-4 py-3 text-sm">
          <span className="font-medium">Mới kể từ lần vào trước:</span>
          {unseen.inbox > 0 && (
            <Link href="/admin/inbox" className="text-indigo hover:underline">
              {unseen.inbox} tin nhắn
            </Link>
          )}
          {unseen.matches > 0 && (
            <Link href="/admin/matches" className="text-indigo hover:underline">
              {unseen.matches} phân tích JD
            </Link>
          )}
          {unseen.chats > 0 && (
            <Link href="/admin/chats" className="text-indigo hover:underline">
              {unseen.chats} hội thoại
            </Link>
          )}
          {unseen.system > 0 && (
            <Link href="/admin/system" className="text-red-700 hover:underline dark:text-red-400">
              {unseen.system} lỗi
            </Link>
          )}
        </div>
      )}

      <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatTile
          label="Khách truy cập"
          value={visits.ok ? visits.data.visitors : null}
          previous={visitsPrev.ok ? visitsPrev.data.visitors : null}
          hint={configured ? undefined : 'Chưa kết nối'}
        />
        <StatTile
          label="Lượt xem trang"
          value={visits.ok ? visits.data.pageviews : null}
          previous={visitsPrev.ok ? visitsPrev.data.pageviews : null}
          hint={configured ? undefined : 'Chưa kết nối'}
        />
        <StatTile label="Phiên chat" value={totals.chatSessions} previous={previous.chatSessions} />
        <StatTile label="Phân tích JD" value={totals.matches} previous={previous.matches} />
        <StatTile label="Tin nhắn" value={totals.contacts} previous={previous.contacts} />
        <StatTile
          label="Chi phí AI"
          value={totals.aiCost}
          previous={previous.aiCost}
          format={(value) => fmtUsd(value, 2)}
          upIsGood={false}
        />
      </div>

      <div className="grid gap-x-6 lg:grid-cols-2">
        <Section title="Lượng truy cập">
          <Card className="p-4">
            {trend.ok ? (
              <TrendChart
                series={[
                  { label: 'Khách truy cập', color: 'var(--indigo)' },
                  { label: 'Lượt xem trang', color: 'var(--teal)' },
                ]}
                points={days.map((day) => ({
                  day,
                  values: [trendByDay.get(day)?.visitors ?? 0, trendByDay.get(day)?.pageviews ?? 0],
                }))}
              />
            ) : (
              <Notice>{analyticsMessage(trend)}</Notice>
            )}
          </Card>
        </Section>

        <Section title="Chatbot và phân tích JD">
          <Card className="p-4">
            <TrendChart
              series={[
                { label: 'Phiên chat', color: 'var(--indigo)' },
                { label: 'Phân tích JD', color: 'var(--teal)' },
              ]}
              points={days.map((day) => ({
                day,
                values: [activity.get(day)?.chatSessions ?? 0, activity.get(day)?.matches ?? 0],
              }))}
            />
          </Card>
        </Section>
      </div>

      {configured && (
        <div className="grid gap-x-6 md:grid-cols-2 xl:grid-cols-4">
          {BREAKDOWNS.map((b, index) => {
            const result = breakdowns[index]!;
            return (
              <Section key={b.dimension} title={b.title}>
                <Card>
                  {result.ok ? (
                    <BarList
                      rows={result.data.map((row) => ({
                        label: b.label(row.key),
                        value: row.visitors,
                        hint: `${fmtInt(row.pageviews)} lượt xem`,
                      }))}
                    />
                  ) : (
                    <p className="text-ink-3 px-4 py-6 text-sm">{analyticsMessage(result)}</p>
                  )}
                </Card>
              </Section>
            );
          })}
        </div>
      )}

      <div className="grid gap-x-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Section title="Hoạt động gần đây">
          <Card>
            {recent.length === 0 ? (
              <p className="text-ink-3 px-4 py-6 text-sm">Chưa có hoạt động nào được ghi.</p>
            ) : (
              <ul className="divide-rule divide-y">
                {recent.map((item) => (
                  <li key={`${item.kind}-${item.id}`}>
                    <Link
                      href={KIND[item.kind].href(item.id)}
                      className="hover:bg-sunk/60 flex items-baseline gap-3 px-4 py-3 text-sm"
                    >
                      <span className="text-ink-3 w-24 shrink-0 text-xs">
                        {KIND[item.kind].label}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{item.summary || '—'}</span>
                      <span className="text-ink-3 hidden shrink-0 text-xs sm:inline">
                        {item.kind === 'match' && item.detail && !item.detail.endsWith('%')
                          ? statusLabel(item.detail)
                          : item.detail}
                      </span>
                      <span className="text-ink-3 shrink-0 text-xs">{fmtRelative(item.at)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </Section>

        <Section title="Chi phí AI hôm nay">
          <Card className="p-5">
            {spend ? (
              <>
                <p className="text-2xl font-semibold">
                  {fmtUsd(spend.spent)}{' '}
                  <span className="text-ink-3 text-base font-normal">
                    / {fmtUsd(spend.budget, 2)}
                  </span>
                </p>
                <div
                  className="bg-teal/15 mt-4 h-2 overflow-hidden rounded-full"
                  role="meter"
                  aria-label="Tỷ lệ ngân sách đã dùng"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(share * 100)}
                >
                  <div
                    className={cn(
                      'h-full rounded-full',
                      share >= 0.9 ? 'bg-red-500' : share >= 0.6 ? 'bg-amber-500' : 'bg-teal',
                    )}
                    style={{ width: `${share * 100}%` }}
                  />
                </div>
                <p className="text-ink-3 mt-2 text-xs">
                  Ngày UTC. Chạm ngân sách thì chatbot và phân tích JD tự dừng gọi model.
                </p>
              </>
            ) : (
              <p className="text-ink-2 text-sm">Không đọc được: Redis chưa cấu hình.</p>
            )}
          </Card>
        </Section>
      </div>
    </div>
  );
}
