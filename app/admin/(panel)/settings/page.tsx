import type { Metadata } from 'next';
import { connection } from 'next/server';
import { getSettings } from '@/lib/settings';
import { spendToday } from '@/lib/rate-limit';
import { fmtUsd } from '@/lib/admin/format';
import { cn } from '@/lib/utils';
import { Card, PageHeader, Section } from '../_ui/ui';
import { clearMatchCache, sendTestDigest, setBudget, setToggle, snapshotNow } from './actions';

export const metadata: Metadata = { title: 'Cài đặt' };

const DONE: Record<string, { text: string; tone: 'ok' | 'warn' }> = {
  saved: { text: 'Đã lưu. Thay đổi có hiệu lực ngay.', tone: 'ok' },
  invalid: { text: 'Yêu cầu không hợp lệ.', tone: 'warn' },
  budget_invalid: { text: 'Ngân sách phải từ 0,1 đến 50 USD.', tone: 'warn' },
  no_redis: { text: 'Redis chưa cấu hình nên không làm được.', tone: 'warn' },
  cache_cleared: { text: 'Đã xóa cache phân tích JD.', tone: 'ok' },
  snapshot: { text: 'Đã chụp số liệu của hôm qua.', tone: 'ok' },
  snapshot_partial: {
    text: 'Đã chụp số liệu hôm qua, nhưng không đọc được Vercel Analytics.',
    tone: 'warn',
  },
  digest_sent: { text: 'Đã gửi email thử tới CONTACT_EMAIL.', tone: 'ok' },
  digest_unconfigured: { text: 'Thiếu RESEND_API_KEY hoặc CONTACT_EMAIL.', tone: 'warn' },
  digest_failed: {
    text: 'Gửi email thất bại. Xem lỗi ở trang Hệ thống hoặc log Vercel.',
    tone: 'warn',
  },
};

function Toggle({
  name,
  label,
  description,
  on,
}: {
  name: 'chatEnabled' | 'matchEnabled' | 'digestEmail';
  label: string;
  description: string;
  on: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-6 px-5 py-4">
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="text-ink-2 mt-0.5 text-sm">{description}</p>
      </div>
      <form action={setToggle} className="shrink-0">
        <input type="hidden" name="key" value={name} />
        <input type="hidden" name="value" value={String(!on)} />
        <button
          type="submit"
          role="switch"
          aria-checked={on}
          aria-label={label}
          className={cn(
            'focus-visible:outline-indigo relative inline-flex h-6 w-11 items-center rounded-full outline-offset-2 transition-colors focus-visible:outline-2',
            on ? 'bg-teal' : 'bg-ink-3/40',
          )}
        >
          <span
            aria-hidden
            className={cn(
              'bg-raised inline-block size-5 rounded-full shadow transition-transform',
              on ? 'translate-x-5.5' : 'translate-x-0.5',
            )}
          />
        </button>
      </form>
    </div>
  );
}

function ActionRow({
  label,
  description,
  action,
  button,
}: {
  label: string;
  description: string;
  action: () => Promise<void>;
  button: string;
}) {
  return (
    <div className="flex items-start justify-between gap-6 px-5 py-4">
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="text-ink-2 mt-0.5 text-sm">{description}</p>
      </div>
      <form action={action} className="shrink-0">
        <button
          type="submit"
          className="border-rule hover:bg-sunk rounded-md border px-3 py-1.5 text-sm"
        >
          {button}
        </button>
      </form>
    </div>
  );
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ done?: string; n?: string }>;
}) {
  // Request-time data only: never attempt this page at build time.
  await connection();
  const [{ done, n }, settings, spend] = await Promise.all([
    searchParams,
    getSettings(),
    spendToday().catch(() => null),
  ]);
  const message = done ? DONE[done] : undefined;
  const envBudget = Number(process.env.AI_DAILY_BUDGET_USD ?? '2');

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Cài đặt"
        description="Mọi thay đổi ở đây có hiệu lực ngay, không cần deploy lại, và được ghi vào nhật ký."
      />

      {message && (
        <p
          role="status"
          className={cn(
            'mt-6 rounded-lg border px-4 py-3 text-sm',
            message.tone === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
              : 'border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200',
          )}
        >
          {message.text}
          {done === 'cache_cleared' && n ? ` (${n} mục)` : ''}
        </p>
      )}

      <Section title="Tính năng AI">
        <Card className="divide-rule divide-y">
          <Toggle
            name="chatEnabled"
            label="Chatbot"
            description="Tắt thì khách thấy “Trợ lý hiện chưa được bật” và không có lần gọi model nào."
            on={settings.chatEnabled}
          />
          <Toggle
            name="matchEnabled"
            label="Phân tích JD"
            description="Tắt thì trang Match từ chối mọi yêu cầu, kể cả kết quả đã có trong cache."
            on={settings.matchEnabled}
          />
          <div className="px-5 py-4">
            <p className="text-sm font-medium">Ngân sách AI mỗi ngày</p>
            <p className="text-ink-2 mt-0.5 text-sm">
              Chạm mức này thì chatbot và phân tích JD dừng gọi model đến hết ngày (UTC). Đang áp
              dụng <strong>{fmtUsd(settings.budgetUsd ?? envBudget, 2)}</strong>
              {settings.budgetUsd ? ' (đặt trong admin)' : ' (mặc định từ biến môi trường)'}
              {spend ? `, hôm nay đã dùng ${fmtUsd(spend.spent)}.` : '.'}
            </p>
            <form action={setBudget} className="mt-3 flex flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor="budget">
                Ngân sách (USD)
              </label>
              <span className="text-ink-2 text-sm">$</span>
              <input
                id="budget"
                name="budget"
                inputMode="decimal"
                defaultValue={settings.budgetUsd ?? ''}
                placeholder={String(envBudget)}
                className="border-rule bg-raised w-24 rounded-md border px-3 py-1.5 text-sm"
              />
              <button
                type="submit"
                className="bg-ink text-paper rounded-md px-3 py-1.5 text-sm font-medium"
              >
                Lưu
              </button>
              <span className="text-ink-3 text-xs">Để trống rồi Lưu để quay về mặc định.</span>
            </form>
          </div>
          <ActionRow
            label="Xóa cache phân tích JD"
            description="Kết quả phân tích được cache 7 ngày. Xóa khi vừa sửa case study và muốn JD cũ được chấm lại."
            action={clearMatchCache}
            button="Xóa cache"
          />
        </Card>
      </Section>

      <Section title="Báo cáo">
        <Card className="divide-rule divide-y">
          <Toggle
            name="digestEmail"
            label="Email tóm tắt hằng ngày"
            description="Mỗi sáng (02:00 giờ Việt Nam) gửi tới CONTACT_EMAIL tóm tắt ngày hôm trước, chỉ khi có hoạt động."
            on={settings.digestEmail}
          />
          <ActionRow
            label="Gửi thử email tóm tắt"
            description="Gửi ngay bản tóm tắt của hôm nay (tính đến lúc này), kể cả khi chưa có gì."
            action={sendTestDigest}
            button="Gửi thử"
          />
          <ActionRow
            label="Chụp số liệu hôm qua ngay"
            description="Cron tự làm việc này mỗi đêm. Dùng khi muốn có ngay dữ liệu để tải về."
            action={snapshotNow}
            button="Chụp ngay"
          />
        </Card>
      </Section>
    </div>
  );
}
