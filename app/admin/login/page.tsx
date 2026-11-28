import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { adminConfig } from '@/lib/admin/config';
import { hasSession } from '@/lib/admin/session';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Đăng nhập' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  if (await hasSession()) redirect('/admin');

  const { next } = await searchParams;
  const configured = adminConfig() !== null;

  return (
    <main className="grid min-h-screen place-items-center px-5 py-12">
      <div className="w-full max-w-sm">
        <p className="text-ink-3 font-mono text-[length:var(--text-micro)] tracking-[0.14em] uppercase">
          Khu vực quản trị
        </p>
        <h1 className="font-display mt-2 text-3xl font-medium">Đăng nhập</h1>

        {configured ? (
          <LoginForm next={typeof next === 'string' ? next : undefined} />
        ) : (
          <div className="border-rule bg-raised text-ink-2 mt-8 rounded-lg border p-5 text-sm leading-relaxed">
            <p className="text-ink font-medium">Trang quản trị chưa được cấu hình.</p>
            <p className="mt-2">
              Chạy <code className="bg-sunk rounded px-1 font-mono">pnpm admin:hash</code>, rồi đặt{' '}
              <code className="font-mono">ADMIN_USERNAME</code>,{' '}
              <code className="font-mono">ADMIN_PASSWORD_HASH</code> và{' '}
              <code className="font-mono">SESSION_SECRET</code> trong biến môi trường.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
