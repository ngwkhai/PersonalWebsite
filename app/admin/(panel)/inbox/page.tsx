import type { Metadata } from 'next';
import { after } from 'next/server';
import { listContacts, PAGE_SIZE, type ContactRow } from '@/lib/admin/queries';
import { markSeen } from '@/lib/admin/seen';
import { countryName, fmtDateTime } from '@/lib/admin/format';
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
import { updateContactStatus } from './actions';

export const metadata: Metadata = { title: 'Hộp thư' };

const STATUS: Record<ContactRow['status'], { label: string; tone: 'info' | 'neutral' | 'good' }> = {
  new: { label: 'Mới', tone: 'info' },
  read: { label: 'Đã đọc', tone: 'neutral' },
  replied: { label: 'Đã trả lời', tone: 'good' },
};

function StatusButton({ id, status, label }: { id: string; status: string; label: string }) {
  return (
    <form action={updateContactStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <button
        type="submit"
        className="border-rule hover:bg-sunk rounded-md border px-2.5 py-1 text-xs"
      >
        {label}
      </button>
    </form>
  );
}

export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const page = pageFrom(params.page);
  const status = (['new', 'read', 'replied'] as const).find((s) => s === one(params.status));
  const { rows, total } = await listContacts({ page, status });
  after(() => markSeen('inbox'));

  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Hộp thư"
        description="Tin nhắn gửi từ form liên hệ. Tin vẫn được lưu ở đây kể cả khi email không gửi được."
      />

      <div className="mt-6">
        <Tabs
          items={[undefined, 'new', 'read', 'replied'].map((value) => ({
            href: withParams('/admin/inbox', {}, { status: value }),
            label: value ? STATUS[value as ContactRow['status']].label : 'Tất cả',
            active: status === value,
          }))}
        />
      </div>

      <div className="mt-4 space-y-3">
        {rows.length === 0 ? (
          <Empty>{status ? 'Không có tin nhắn nào ở mục này.' : 'Chưa có tin nhắn nào.'}</Empty>
        ) : (
          rows.map((row) => (
            <Card key={row.id} className="p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{row.name}</span>
                <a href={`mailto:${row.email}`} className="text-indigo text-sm hover:underline">
                  {row.email}
                </a>
                <Badge tone={STATUS[row.status].tone}>{STATUS[row.status].label}</Badge>
                {!row.delivered && <Badge tone="bad">Email không gửi được</Badge>}
                <span className="text-ink-3 ml-auto text-xs">
                  {fmtDateTime(row.createdAt)} · {countryName(row.country)}
                </span>
              </div>
              <p className="text-ink-2 mt-3 text-sm leading-relaxed whitespace-pre-wrap">
                {row.message}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <a
                  href={`mailto:${row.email}?subject=${encodeURIComponent('Re: Portfolio message')}`}
                  className="bg-ink text-paper rounded-md px-2.5 py-1 text-xs font-medium"
                >
                  Trả lời qua email
                </a>
                {row.status !== 'read' && <StatusButton id={row.id} status="read" label="Đã đọc" />}
                {row.status !== 'replied' && (
                  <StatusButton id={row.id} status="replied" label="Đã trả lời" />
                )}
                {row.status !== 'new' && (
                  <StatusButton id={row.id} status="new" label="Đánh dấu chưa đọc" />
                )}
              </div>
            </Card>
          ))
        )}
        <Pagination
          page={page}
          total={total}
          pageSize={PAGE_SIZE}
          href={(p) => withParams('/admin/inbox', { status }, { page: String(p) })}
        />
      </div>
    </div>
  );
}
