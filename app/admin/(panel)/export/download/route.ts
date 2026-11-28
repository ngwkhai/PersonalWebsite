import { after } from 'next/server';
import { headers } from 'next/headers';
import { hasSession } from '@/lib/admin/session';
import { exportTables } from '@/lib/admin/export';
import { audit } from '@/lib/admin/audit';
import { toCsv } from '@/lib/admin/csv';
import { zip } from '@/lib/admin/zip';
import { utcDay } from '@/lib/admin/format';
import { hashVisitor } from '@/lib/privacy';
import { clientKey } from '@/lib/rate-limit';

export const maxDuration = 60;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The admin's data download: one JSON file, or a ZIP of one CSV per table. */
export async function GET(request: Request) {
  // Route handlers are not wrapped by the panel layout, so this checks itself.
  if (!(await hasSession())) return Response.json({ error: 'unauthorized' }, { status: 401 });

  const url = new URL(request.url);
  let since = url.searchParams.get('from') ?? '';
  let until = url.searchParams.get('to') ?? '';
  if (!DAY.test(since)) since = utcDay(-29);
  if (!DAY.test(until)) until = utcDay(0);
  if (since > until) [since, until] = [until, since];
  const format = url.searchParams.get('format') === 'json' ? 'json' : 'zip';

  const tables = await exportTables(since, until);
  const name = `portfolio-data_${since}_${until}`;
  const visitor = hashVisitor(clientKey(await headers()));
  after(() => audit('data_exported', { since, until, format }, visitor));

  if (format === 'json') {
    const body = JSON.stringify(
      { exportedAt: new Date().toISOString(), since, until, ...tables },
      null,
      2,
    );
    return new Response(body, {
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'content-disposition': `attachment; filename="${name}.json"`,
        'cache-control': 'no-store',
      },
    });
  }

  const files = Object.entries(tables).map(([table, rows]) => ({
    name: `${table}.csv`,
    data: toCsv(rows as Record<string, unknown>[]),
  }));
  files.push({
    name: 'README.txt',
    data: [
      `Dữ liệu portfolio từ ${since} đến ${until} (ngày UTC), xuất lúc ${new Date().toISOString()}.`,
      '',
      'daily.csv            Mỗi ngày một dòng: Vercel Analytics + tổng hoạt động. Cột snapshot là JSON đầy đủ.',
      'chat_sessions.csv    Mỗi cuộc trò chuyện với chatbot.',
      'chat_turns.csv       Từng câu hỏi và câu trả lời, nối với chat_sessions qua session_id.',
      'feedback.csv         Đánh giá 👍 (1) / 👎 (-1), nối với chat_turns qua session_id + message_id.',
      'match_runs.csv       Các lần phân tích JD, kèm JD và kết quả (JSON).',
      'contact_messages.csv Tin nhắn từ form liên hệ.',
      'events.csv           Hành vi: mở chat, tải CV, xem dự án, đổi ngôn ngữ, link ra ngoài.',
      '',
      'Cột visitor là mã băm của IP, không thể đảo ngược thành địa chỉ IP.',
      'Dữ liệu chi tiết chỉ giữ 90 ngày; daily.csv thì giữ lâu dài.',
    ].join('\r\n'),
  });

  return new Response(zip(files) as BodyInit, {
    headers: {
      'content-type': 'application/zip',
      'content-disposition': `attachment; filename="${name}.zip"`,
      'cache-control': 'no-store',
    },
  });
}
