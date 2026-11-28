import type { Metadata } from 'next';
import { connection } from 'next/server';
import { snapshotCoverage } from '@/lib/admin/export';
import { fmtDay, utcDay } from '@/lib/admin/format';
import { Card, PageHeader, Section } from '../_ui/ui';

export const metadata: Metadata = { title: 'Tải dữ liệu' };

const field = 'border-rule bg-raised mt-1.5 block rounded-md border px-3 py-2 text-sm';

export default async function ExportPage() {
  // Request-time data only: never attempt this page at build time.
  await connection();
  const coverage = await snapshotCoverage();

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Tải dữ liệu"
        description="Tải toàn bộ dữ liệu trong một khoảng ngày về máy: số liệu theo ngày cùng mọi hội thoại, phân tích JD, tin nhắn và hành vi."
      />

      <Section title="Chọn khoảng ngày">
        <Card className="p-5">
          <form action="/admin/export/download" method="get" className="space-y-5">
            <div className="flex flex-wrap gap-4">
              <label className="text-sm font-medium">
                Từ ngày
                <input
                  type="date"
                  name="from"
                  defaultValue={utcDay(-29)}
                  className={field}
                  required
                />
              </label>
              <label className="text-sm font-medium">
                Đến ngày
                <input type="date" name="to" defaultValue={utcDay(0)} className={field} required />
              </label>
            </div>

            <fieldset>
              <legend className="text-sm font-medium">Định dạng</legend>
              <div className="mt-2 space-y-2 text-sm">
                <label className="flex items-start gap-2.5">
                  <input type="radio" name="format" value="zip" defaultChecked className="mt-1" />
                  <span>
                    <span className="font-medium">ZIP gồm các file CSV</span>
                    <span className="text-ink-2 block">
                      Mở được bằng Excel, Numbers, Google Sheets. Mỗi bảng một file, kèm README.
                    </span>
                  </span>
                </label>
                <label className="flex items-start gap-2.5">
                  <input type="radio" name="format" value="json" className="mt-1" />
                  <span>
                    <span className="font-medium">Một file JSON</span>
                    <span className="text-ink-2 block">
                      Đầy đủ cấu trúc, tiện cho xử lý bằng code.
                    </span>
                  </span>
                </label>
              </div>
            </fieldset>

            <button
              type="submit"
              className="bg-ink text-paper rounded-md px-4 py-2 text-sm font-semibold"
            >
              Tải về
            </button>
          </form>
        </Card>
      </Section>

      <Section title="Lưu ý">
        <ul className="text-ink-2 list-disc space-y-1.5 pl-5 text-sm">
          <li>Ngày tính theo giờ UTC (7 giờ sáng giờ Việt Nam là 0 giờ UTC).</li>
          <li>
            Hội thoại, JD, hành vi chỉ được giữ <strong>90 ngày</strong>; tin nhắn liên hệ 365 ngày.
            Muốn giữ lâu hơn thì tải về định kỳ.
          </li>
          <li>
            Bảng <code className="font-mono">daily</code> được cron chụp mỗi ngày lúc 02:00 giờ Việt
            Nam và giữ lâu dài, kể cả số liệu Vercel Analytics (gói Hobby chỉ giữ 1 tháng).{' '}
            {coverage?.days
              ? `Hiện có ${coverage.days} ngày, từ ${fmtDay(coverage.first!)} đến ${fmtDay(coverage.last!)}.`
              : 'Chưa có ngày nào: snapshot đầu tiên có sau lần chạy cron kế tiếp.'}
          </li>
        </ul>
      </Section>
    </div>
  );
}
