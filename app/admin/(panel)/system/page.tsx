import type { Metadata } from 'next';
import { after, connection } from 'next/server';
import { healthChecks, type Check } from '@/lib/admin/health';
import { recentAudit, recentErrors } from '@/lib/admin/queries';
import { markSeen } from '@/lib/admin/seen';
import { fmtDateTime } from '@/lib/admin/format';
import { cn } from '@/lib/utils';
import { Badge, Card, PageHeader, Section } from '../_ui/ui';

export const metadata: Metadata = { title: 'Hệ thống' };

const STATE: Record<Check['state'], { label: string; dot: string }> = {
  ok: { label: 'Hoạt động', dot: 'bg-emerald-500' },
  missing: { label: 'Chưa cấu hình', dot: 'bg-amber-500' },
  error: { label: 'Lỗi', dot: 'bg-red-500' },
};

const AUDIT: Record<string, string> = {
  login: 'Đăng nhập',
  logout: 'Đăng xuất',
  login_failed: 'Đăng nhập thất bại',
  login_rate_limited: 'Bị chặn vì thử quá nhiều',
  setting_changed: 'Đổi cài đặt',
  match_cache_cleared: 'Xóa cache phân tích JD',
  snapshot_taken: 'Chụp số liệu thủ công',
  digest_test: 'Gửi thử email tóm tắt',
  data_exported: 'Tải dữ liệu về máy',
};

export default async function SystemPage() {
  // Request-time data only: never attempt this page at build time.
  await connection();
  const [checks, errors, audit] = await Promise.all([
    healthChecks(),
    recentErrors(20),
    recentAudit(15),
  ]);
  after(() => markSeen('system'));

  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Hệ thống"
        description="Trạng thái dịch vụ, lỗi gần đây và nhật ký đăng nhập."
      />

      <Section title="Trạng thái dịch vụ">
        <Card>
          <ul className="divide-rule divide-y">
            {checks.map((check) => (
              <li
                key={check.key}
                className="flex flex-col gap-1 px-5 py-4 sm:flex-row sm:items-center sm:gap-6"
              >
                <span className="flex w-56 shrink-0 items-center gap-2.5 text-sm font-medium">
                  <span aria-hidden className={cn('size-2 rounded-full', STATE[check.state].dot)} />
                  {check.label}
                </span>
                <span className="text-ink-2 flex-1 text-sm">{check.note}</span>
                <span className="text-ink-3 font-mono text-xs">{STATE[check.state].label}</span>
              </li>
            ))}
          </ul>
        </Card>
      </Section>

      <Section title="Lỗi gần đây">
        <Card>
          {errors.length === 0 ? (
            <p className="text-ink-3 px-4 py-6 text-sm">Không có lỗi nào. 🎉</p>
          ) : (
            <ul className="divide-rule divide-y">
              {errors.map((error) => (
                <li key={error.id} className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Badge tone="bad">{error.source}</Badge>
                    <span className="min-w-0 flex-1 truncate text-sm">{error.message}</span>
                    <span className="text-ink-3 text-xs">{fmtDateTime(error.createdAt)}</span>
                  </div>
                  {error.detail && (
                    <details className="mt-2">
                      <summary className="text-ink-3 cursor-pointer text-xs">Stack trace</summary>
                      <pre className="text-ink-2 bg-sunk mt-2 max-h-64 overflow-auto rounded p-3 font-mono text-[0.7rem]">
                        {error.detail}
                      </pre>
                    </details>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </Section>

      <Section title="Nhật ký thao tác">
        <Card>
          {audit.length === 0 ? (
            <p className="text-ink-3 px-4 py-6 text-sm">Chưa có.</p>
          ) : (
            <ul className="divide-rule divide-y text-sm">
              {audit.map((entry) => (
                <li key={entry.id} className="flex justify-between px-4 py-2.5">
                  <span
                    className={cn(
                      entry.action === 'login_failed' ||
                        (entry.action === 'login_rate_limited' && 'text-red-700 dark:text-red-400'),
                    )}
                  >
                    {AUDIT[entry.action] ?? entry.action}
                  </span>
                  <span className="text-ink-3 text-xs">{fmtDateTime(entry.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </Section>
    </div>
  );
}
