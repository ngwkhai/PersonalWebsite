import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { chatDetail } from '@/lib/admin/queries';
import {
  countryName,
  DEVICE,
  fmtDateTime,
  fmtInt,
  fmtMs,
  fmtRelative,
  fmtUsd,
  LOCALE_LABEL,
} from '@/lib/admin/format';
import { Badge, Card, PageHeader, Section, StatusBadge } from '../../_ui/ui';

export const metadata: Metadata = { title: 'Chi tiết hội thoại' };

export default async function ChatDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await chatDetail(decodeURIComponent(id).slice(0, 100));
  if (!detail) notFound();
  const { session, turns, others } = detail;

  return (
    <div className="max-w-4xl">
      <Link href="/admin/chats" className="text-ink-2 hover:text-ink text-sm">
        ← Hội thoại
      </Link>
      <div className="mt-3">
        <PageHeader
          title="Chi tiết hội thoại"
          description={
            <>
              Bắt đầu {fmtDateTime(session.startedAt)} · {session.turns} lượt ·{' '}
              {LOCALE_LABEL[session.locale] ?? session.locale} · {countryName(session.country)} ·{' '}
              {session.device ? (DEVICE[session.device] ?? session.device) : 'thiết bị không rõ'} ·
              tổng chi phí {fmtUsd(session.costUsd)}
            </>
          }
        />
      </div>

      <ol className="mt-8 space-y-6">
        {turns.map((turn, index) => (
          <li key={turn.id}>
            <Card className="overflow-hidden">
              <div className="border-rule bg-sunk/50 flex flex-wrap items-center gap-2 border-b px-4 py-2 text-xs">
                <span className="text-ink-3 font-mono">#{index + 1}</span>
                <span className="text-ink-3">{fmtDateTime(turn.createdAt)}</span>
                <StatusBadge status={turn.status} />
                {turn.rating === 1 && <Badge tone="good">👍 Hữu ích</Badge>}
                {turn.rating === -1 && <Badge tone="bad">👎 Chưa hữu ích</Badge>}
                <span className="text-ink-3 ml-auto font-mono">
                  {fmtInt(turn.inputTokens ?? 0)} → {fmtInt(turn.outputTokens ?? 0)} token ·{' '}
                  {fmtUsd(turn.costUsd)} · {fmtMs(turn.latencyMs)}
                </span>
              </div>

              <div className="space-y-4 px-4 py-4">
                <p className="bg-sunk ml-auto w-fit max-w-[85%] rounded-md px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap">
                  {turn.question || '—'}
                </p>

                {turn.tools && turn.tools.length > 0 && (
                  <ul className="flex flex-wrap gap-1.5">
                    {turn.tools.map((tool, i) => (
                      <li
                        key={i}
                        className="border-rule text-ink-2 rounded border px-2 py-0.5 font-mono text-[0.7rem]"
                        title={JSON.stringify(tool.input)}
                      >
                        {tool.name}
                        {typeof (tool.input as { query?: unknown })?.query === 'string' &&
                          `: “${(tool.input as { query: string }).query}”`}
                        {typeof (tool.input as { slug?: unknown })?.slug === 'string' &&
                          `: ${(tool.input as { slug: string }).slug}`}
                        {typeof (tool.input as { target?: unknown })?.target === 'string' &&
                          ` → ${(tool.input as { target: string }).target}`}
                      </li>
                    ))}
                  </ul>
                )}

                {turn.answer ? (
                  <div className="prose-notebook !text-ink !max-w-none !text-[0.92rem] !leading-[1.65]">
                    <Markdown remarkPlugins={[remarkGfm]}>{turn.answer}</Markdown>
                  </div>
                ) : (
                  <p className="text-ink-3 text-sm">Không có câu trả lời.</p>
                )}

                {turn.sources && turn.sources.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-ink-3 text-xs">Nguồn truy xuất:</span>
                    {[...new Map(turn.sources.map((s) => [s.url, s])).values()].map((source) => (
                      <a
                        key={source.url}
                        href={source.url}
                        target="_blank"
                        rel="noreferrer"
                        className="border-rule text-ink-2 hover:text-ink rounded border px-1.5 py-0.5 font-mono text-[0.68rem]"
                        title={source.title}
                      >
                        {source.url}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          </li>
        ))}
      </ol>

      {others.length > 0 && (
        <Section title="Các hội thoại khác của khách này">
          <Card>
            <ul className="divide-rule divide-y text-sm">
              {others.map((other) => (
                <li key={other.id}>
                  <Link
                    href={`/admin/chats/${encodeURIComponent(other.id)}`}
                    className="hover:bg-sunk/60 flex justify-between px-4 py-2.5"
                  >
                    <span>{other.turns} lượt</span>
                    <span className="text-ink-3 text-xs">{fmtRelative(other.lastAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </Section>
      )}
    </div>
  );
}
