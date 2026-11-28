import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { matchDetail } from '@/lib/admin/queries';
import { countryName, fmtDateTime, fmtMs, fmtUsd, LOCALE_LABEL } from '@/lib/admin/format';
import { Badge, Card, PageHeader, Section, StatusBadge } from '../../_ui/ui';

export const metadata: Metadata = { title: 'Chi tiết phân tích JD' };

const LEVEL = {
  strong: { label: 'Mạnh', tone: 'good' },
  partial: { label: 'Một phần', tone: 'warn' },
  none: { label: 'Chưa có', tone: 'bad' },
} as const;

export default async function MatchDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const match = await matchDetail(id);
  if (!match) notFound();
  const result = match.result;

  return (
    <div className="max-w-4xl">
      <Link href="/admin/matches" className="text-ink-2 hover:text-ink text-sm">
        ← Phân tích JD
      </Link>
      <div className="mt-3">
        <PageHeader
          title={match.role || 'Chi tiết phân tích JD'}
          description={
            <>
              {fmtDateTime(match.createdAt)} · {LOCALE_LABEL[match.locale] ?? match.locale} ·{' '}
              {countryName(match.country)} · {fmtUsd(match.costUsd)} · {fmtMs(match.latencyMs)}
            </>
          }
          actions={
            <div className="flex items-center gap-2">
              <StatusBadge status={match.status} />
              {match.cacheHit && <Badge tone="info">Trúng cache</Badge>}
              {match.score != null && (
                <span className="text-3xl font-semibold">{match.score}%</span>
              )}
            </div>
          }
        />
      </div>

      {result?.verdict && (
        <p className="mt-8 max-w-3xl text-lg leading-relaxed font-medium">{result.verdict}</p>
      )}

      {result?.requirements && result.requirements.length > 0 && (
        <Section title="Đánh giá từng yêu cầu">
          <Card>
            <ul className="divide-rule divide-y">
              {result.requirements.map((item, index) => {
                const level = item.level ? LEVEL[item.level] : null;
                return (
                  <li key={index} className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {level && <Badge tone={level.tone}>{level.label}</Badge>}
                      <Badge>{item.kind === 'must' ? 'Bắt buộc' : 'Nên có'}</Badge>
                      <span className="text-sm font-medium">{item.requirement}</span>
                    </div>
                    {item.note && <p className="text-ink-2 mt-1.5 text-sm">{item.note}</p>}
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-indigo mt-1 inline-block font-mono text-xs hover:underline"
                      >
                        {item.url}
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        </Section>
      )}

      {result?.talkingPoints && result.talkingPoints.length > 0 && (
        <Section title="Gợi ý khi phỏng vấn">
          <ul className="text-ink-2 list-disc space-y-1.5 pl-5 text-sm">
            {result.talkingPoints.map((point, index) => (
              <li key={index}>{point}</li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Mô tả công việc khách đã dán">
        <Card className="p-4">
          <pre className="text-ink-2 max-h-[32rem] overflow-auto font-mono text-xs leading-relaxed whitespace-pre-wrap">
            {match.jd}
          </pre>
        </Card>
      </Section>
    </div>
  );
}
