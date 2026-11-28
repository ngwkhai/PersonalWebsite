'use client';

import { useActionState } from 'react';
import { login, type LoginState } from '../actions';

const MESSAGES: Record<NonNullable<LoginState['error']>, string> = {
  invalid: 'Tên đăng nhập hoặc mật khẩu không đúng.',
  rate: 'Thử quá nhiều lần. Vui lòng đợi 15 phút rồi thử lại.',
  unconfigured: 'Trang quản trị chưa sẵn sàng: thiếu cấu hình đăng nhập hoặc Redis.',
};

const field =
  'border-rule bg-raised text-ink focus-visible:outline-indigo mt-1.5 block w-full rounded-md border px-3 py-2.5 text-base outline-offset-2 focus-visible:outline-2';

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});

  return (
    <form action={action} className="mt-8 space-y-5" noValidate>
      {next ? <input type="hidden" name="next" value={next} /> : null}

      <label className="block text-sm font-medium">
        Tên đăng nhập
        <input
          name="username"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          className={field}
        />
      </label>

      <label className="block text-sm font-medium">
        Mật khẩu
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={field}
        />
      </label>

      <p role="alert" aria-live="polite" className="min-h-5 text-sm text-red-700 dark:text-red-400">
        {state.error ? MESSAGES[state.error] : null}
      </p>

      <button
        type="submit"
        disabled={pending}
        className="bg-ink text-paper focus-visible:outline-indigo w-full rounded-md px-4 py-2.5 text-sm font-semibold outline-offset-2 transition-opacity focus-visible:outline-2 disabled:opacity-60"
      >
        {pending ? 'Đang kiểm tra…' : 'Đăng nhập'}
      </button>
    </form>
  );
}
