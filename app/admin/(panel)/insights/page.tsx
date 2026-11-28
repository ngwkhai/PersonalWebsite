import type { Metadata } from 'next';
import Link from 'next/link';
import {
  commonGaps,
  dislikedAnswers,
  feedbackSplit,
  repeatedQuestions,
  unsourcedQuestions,
  type QuestionRow,
} from '@/lib/admin/queries';
import { fmtRelative, LOCALE_LABEL, rangeFrom } from '@/lib/admin/format';
import { BarList, Card, PageHeader, Section, StatTile, Tabs } from '../_ui/ui';

export const metadata: Metadata = { title: 'Insights' };

function QuestionList({ rows, empty }: { rows: QuestionRow[]; empty: string }) {
  if (rows.length === 0) return <p className="text-ink-3 px-4 py-6 text-sm">{empty}</p>;
  return (
    <ul className="divide-rule divide-y">
      {rows.map((row, index) => (
        <li key={`${row.sessionId}-${index}`}>
          <Link
            href={`/admin/chats/${encodeURIComponent(row.sessionId)}`}
            className="hover:bg-sunk/60 block px-4 py-3"
          >
            <span className="flex items-baseline gap-3">
              <span className="min-w-0 flex-1 text-sm font-medium">{row.question}</span>
              <span className="text-ink-3 shrink-0 text-xs">
                {LOCALE_LABEL[row.locale] ?? row.locale} · {fmtRelative(row.createdAt)}
              </span>
            </span>
            {row.answer && (
              <span className="text-ink-2 mt-1 line-clamp-2 block text-xs">{row.answer}</span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function InsightsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const range = rangeFrom((await searchParams).range ?? '30');
  const [unsourced, disliked, repeated, gaps, split] = await Promise.all([
    unsourcedQuestions(range.since, range.until),
    dislikedAnswers(range.since, range.until),
    repeatedQuestions(range.since, range.until),
    commonGaps(range.since, range.until),
    feedbackSplit(range.since, range.until),
  ]);
  const rated = split.up + split.down;

  return (
    <div className="max-w-6xl">
      <PageHeader
        title="Insights"
        description="Những chỗ chatbot và hồ sơ chưa trả lời được. Đây là danh sách nên viết thêm hay sửa nội dung gì."
        actions={
          <Tabs
            items={[7, 30].map((d) => ({
              href: `/admin/insights?range=${d}`,
              label: `${d} ngày`,
              active: range.days === d,
            }))}
          />
        }
      />

      <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Câu trả lời" value={split.answered} />
        <StatTile label="Được đánh giá" value={rated} hint="👍 hoặc 👎" />
        <StatTile
          label="Tỷ lệ 👍"
          value={rated ? split.up / rated : null}
          format={(v) => `${Math.round(v * 100)}%`}
          hint={rated ? undefined : 'Chưa có đánh giá'}
        />
        <StatTile
          label="Không tìm được nguồn"
          value={unsourced.length}
          hint="trong danh sách dưới"
        />
      </div>

      <div className="grid gap-x-6 lg:grid-cols-2">
        <Section title="Câu hỏi không tìm được nguồn">
          <Card>
            <QuestionList
              rows={unsourced}
              empty="Chatbot tìm được nguồn cho mọi câu hỏi trong khoảng này."
            />
          </Card>
          <p className="text-ink-3 mt-2 text-xs">
            Chatbot đã trả lời nhưng không truy xuất được đoạn nào từ case study. Thường là chủ đề
            hồ sơ chưa nói tới.
          </p>
        </Section>

        <Section title="Câu trả lời bị 👎">
          <Card>
            <QuestionList
              rows={disliked}
              empty="Chưa có câu trả lời nào bị đánh giá chưa hữu ích."
            />
          </Card>
        </Section>

        <Section title="Câu hỏi lặp lại">
          <Card>
            <BarList
              rows={repeated.map((r) => ({ label: r.question, value: r.times }))}
              empty="Chưa có câu hỏi nào được hỏi từ hai lần trở lên."
            />
          </Card>
          <p className="text-ink-3 mt-2 text-xs">
            Câu hỏi được hỏi nhiều lần nên có câu trả lời sẵn trên trang, hoặc thành câu gợi ý trong
            chatbot.
          </p>
        </Section>

        <Section title="Yêu cầu JD hay bị thiếu">
          <Card>
            <BarList
              rows={gaps.map((g) => ({ label: g.requirement, value: g.times }))}
              empty="Chưa có yêu cầu nào bị đánh giá là không có bằng chứng."
            />
          </Card>
        </Section>
      </div>
    </div>
  );
}
