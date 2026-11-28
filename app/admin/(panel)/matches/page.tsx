import type { Metadata } from 'next';
import Link from 'next/link';
import { after } from 'next/server';
import { commonGaps, listMatches, PAGE_SIZE } from '@/lib/admin/queries';
import { markSeen } from '@/lib/admin/seen';
import { countryName, fmtMs, fmtRelative, fmtUsd, LOCALE_LABEL, utcDay } from '@/lib/admin/format';
import {
  BarList,
  Badge,
  Card,
  Empty,
  one,
  PageHeader,
  pageFrom,
  Pagination,
  Section,
  StatusBadge,
  Tabs,
  withParams,
} from '../_ui/ui';

export const metadata: Metadata = { title: 'Phân tích JD' };

const STATUSES = [
  { value: undefined, label: 'Tất cả' },
  { value: 'ok', label: 'Thành công' },
  { value: 'no_evidence', label: 'Không có bằng chứng' },
  { value: 'error', label: 'Lỗi' },
  { value: 'rate', label: 'Bị chặn' },
];

export default async function MatchesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const page = pageFrom(params.page);
  const status = STATUSES.find((s) => s.value && s.value === one(params.status))?.value;

  const [{ rows, total }, gaps] = await Promise.all([
    listMatches({ page, status }),
    commonGaps(utcDay(-29), utcDay(0)),
  ]);
  after(() => markSeen('matches'));

  return (
    <div className="max-w-6xl">
      <PageHeader
        title="Phân tích JD"
        description="Những mô tả công việc khách đã dán vào trang Match, và kết quả họ nhận được."
      />

      <div className="mt-6">
        <Tabs
          items={STATUSES.map((s) => ({
            href: withParams('/admin/matches', {}, { status: s.value }),
            label: s.label,
            active: status === s.value,
          }))}
        />
      </div>

      <div className="mt-4 grid gap-6 xl:grid-cols-[1fr_20rem]">
        <div className="min-w-0">
          {rows.length === 0 ? (
            <Empty>{status ? 'Không có lượt nào khớp bộ lọc.' : 'Chưa có ai phân tích JD.'}</Empty>
          ) : (
            <Card>
              <ul className="divide-rule divide-y">
                {rows.map((row) => (
                  <li key={row.id}>
                    <Link
                      href={`/admin/matches/${row.id}`}
                      className="hover:bg-sunk/60 flex gap-4 px-4 py-3"
                    >
                      <span className="w-12 shrink-0 text-right">
                        {row.score != null ? (
                          <span className="text-lg font-semibold">{row.score}%</span>
                        ) : (
                          <span className="text-ink-3">—</span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">
                          {row.role || row.excerpt}
                        </span>
                        {row.role && (
                          <span className="text-ink-3 block truncate text-xs">{row.excerpt}</span>
                        )}
                        <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                          <StatusBadge status={row.status} />
                          {row.cacheHit && <Badge tone="info">Cache</Badge>}
                          <span className="text-ink-3">
                            {LOCALE_LABEL[row.locale] ?? row.locale} · {countryName(row.country)} ·{' '}
                            {fmtUsd(row.costUsd)} · {fmtMs(row.latencyMs)}
                          </span>
                        </span>
                      </span>
                      <span className="text-ink-3 shrink-0 text-xs">
                        {fmtRelative(row.createdAt)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Pagination
            page={page}
            total={total}
            pageSize={PAGE_SIZE}
            href={(p) => withParams('/admin/matches', { status }, { page: String(p) })}
          />
        </div>

        <Section title="Yêu cầu hay bị thiếu · 30 ngày" className="mt-0">
          <Card>
            <BarList
              rows={gaps.map((gap) => ({ label: gap.requirement, value: gap.times }))}
              empty="Chưa có yêu cầu nào bị đánh giá là không có bằng chứng."
            />
          </Card>
          <p className="text-ink-3 mt-2 text-xs leading-relaxed">
            Các yêu cầu trong JD mà hồ sơ chưa có bằng chứng, xếp theo số lần gặp. Đây là gợi ý nên
            bổ sung dự án hoặc kỹ năng gì.
          </p>
        </Section>
      </div>
    </div>
  );
}
