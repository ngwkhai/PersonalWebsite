import type { Metadata } from 'next';
import Link from 'next/link';
import { after } from 'next/server';
import { listChats, PAGE_SIZE, type ChatFlag } from '@/lib/admin/queries';
import { markSeen } from '@/lib/admin/seen';
import { countryName, DEVICE, fmtRelative, fmtUsd, LOCALE_LABEL } from '@/lib/admin/format';
import {
  Badge,
  Card,
  Empty,
  one,
  PageHeader,
  pageFrom,
  Pagination,
  Tabs,
  withParams,
} from '../_ui/ui';

export const metadata: Metadata = { title: 'Hội thoại' };

const FLAGS: { value?: ChatFlag; label: string }[] = [
  { label: 'Tất cả' },
  { value: 'disliked', label: 'Bị 👎' },
  { value: 'unsourced', label: 'Không có nguồn' },
  { value: 'issue', label: 'Có lỗi / bị chặn' },
  { value: 'long', label: '≥ 5 lượt' },
];

export default async function ChatsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const page = pageFrom(params.page);
  const flag = FLAGS.find((f) => f.value && f.value === one(params.flag))?.value;
  const locale = ['en', 'vi', 'fr'].includes(one(params.locale) ?? '')
    ? one(params.locale)
    : undefined;
  const q = one(params.q)?.slice(0, 100);
  const current = { flag, locale, q };

  const { rows, total } = await listChats({ page, flag, locale, q });
  after(() => markSeen('chats'));

  return (
    <div className="max-w-6xl">
      <PageHeader
        title="Hội thoại"
        description="Mọi cuộc trò chuyện với chatbot. Bấm vào một dòng để xem lại toàn bộ."
      />

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Tabs
          items={FLAGS.map((f) => ({
            href: withParams('/admin/chats', current, { flag: f.value, page: undefined }),
            label: f.label,
            active: flag === f.value,
          }))}
        />
        <form
          className="flex flex-1 flex-wrap items-center justify-end gap-2"
          action="/admin/chats"
        >
          {flag && <input type="hidden" name="flag" value={flag} />}
          <select
            name="locale"
            defaultValue={locale ?? ''}
            aria-label="Ngôn ngữ"
            className="border-rule bg-raised rounded-md border px-2 py-1.5 text-sm"
          >
            <option value="">Mọi ngôn ngữ</option>
            <option value="vi">Tiếng Việt</option>
            <option value="en">English</option>
            <option value="fr">Français</option>
          </select>
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Tìm trong câu hỏi, câu trả lời…"
            aria-label="Tìm kiếm"
            className="border-rule bg-raised w-64 rounded-md border px-3 py-1.5 text-sm"
          />
          <button
            type="submit"
            className="bg-ink text-paper rounded-md px-3 py-1.5 text-sm font-medium"
          >
            Lọc
          </button>
        </form>
      </div>

      <div className="mt-4">
        {rows.length === 0 ? (
          <Empty>
            {flag || locale || q ? 'Không có hội thoại nào khớp bộ lọc.' : 'Chưa có hội thoại nào.'}
          </Empty>
        ) : (
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[44rem] text-left text-sm">
              <thead className="text-ink-3 border-rule border-b text-xs">
                <tr>
                  <th className="px-4 py-2.5 font-normal">Câu hỏi đầu tiên</th>
                  <th className="px-2 py-2.5 font-normal">Lượt</th>
                  <th className="px-2 py-2.5 font-normal">Khách</th>
                  <th className="px-2 py-2.5 text-right font-normal">Chi phí</th>
                  <th className="px-4 py-2.5 text-right font-normal">Lần cuối</th>
                </tr>
              </thead>
              <tbody className="divide-rule divide-y">
                {rows.map((row) => (
                  <tr key={row.id} className="hover:bg-sunk/60 align-top">
                    <td className="max-w-0 px-4 py-3">
                      <Link
                        href={`/admin/chats/${encodeURIComponent(row.id)}`}
                        className="block truncate font-medium hover:underline"
                      >
                        {row.firstQuestion || '(không có câu hỏi)'}
                      </Link>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {row.disliked && <Badge tone="bad">👎</Badge>}
                        {row.liked && <Badge tone="good">👍</Badge>}
                        {row.hasIssue && <Badge tone="warn">Có lỗi / bị chặn</Badge>}
                        {row.unsourced && <Badge>Không có nguồn</Badge>}
                      </div>
                    </td>
                    <td className="px-2 py-3 font-mono tabular-nums">{row.turns}</td>
                    <td className="text-ink-2 px-2 py-3 text-xs whitespace-nowrap">
                      {LOCALE_LABEL[row.locale] ?? row.locale} · {countryName(row.country)}
                      <br />
                      {row.device ? (DEVICE[row.device] ?? row.device) : '—'}
                    </td>
                    <td className="px-2 py-3 text-right font-mono text-xs tabular-nums">
                      {fmtUsd(row.costUsd)}
                    </td>
                    <td className="text-ink-3 px-4 py-3 text-right text-xs whitespace-nowrap">
                      {fmtRelative(row.lastAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
        <Pagination
          page={page}
          total={total}
          pageSize={PAGE_SIZE}
          href={(p) => withParams('/admin/chats', current, { page: String(p) })}
        />
      </div>
    </div>
  );
}
