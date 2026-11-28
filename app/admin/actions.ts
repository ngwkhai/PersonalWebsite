'use server';

import { after } from 'next/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { adminConfig, safeNext } from '@/lib/admin/config';
import { checkCredentials } from '@/lib/admin/password';
import { createSession, deleteSession, verifySession } from '@/lib/admin/session';
import { audit } from '@/lib/admin/audit';
import { hashVisitor } from '@/lib/privacy';
import { adminLoginGlobalLimit, adminLoginLimit, clientKey, redis } from '@/lib/rate-limit';

export type LoginState = { error?: 'invalid' | 'rate' | 'unconfigured' };

const schema = z.object({
  username: z.string().trim().min(1).max(100),
  password: z.string().min(1).max(200),
  next: z.string().max(200).optional(),
});

export async function login(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const config = adminConfig();
  // Without Redis nothing would stop a password-guessing script, so the admin
  // stays shut in production rather than run without a limit.
  if (!config || (process.env.NODE_ENV === 'production' && !redis)) {
    return { error: 'unconfigured' };
  }

  const requestHeaders = await headers();
  const ip = clientKey(requestHeaders);
  const visitor = hashVisitor(ip);

  for (const [limit, key] of [
    [adminLoginLimit, ip],
    [adminLoginGlobalLimit, 'all'],
  ] as const) {
    if (limit && !(await limit.limit(key)).success) {
      after(() => audit('login_rate_limited', null, visitor));
      return { error: 'rate' };
    }
  }

  const parsed = schema.safeParse({
    username: formData.get('username'),
    password: formData.get('password'),
    next: formData.get('next') ?? undefined,
  });
  if (!parsed.success) return { error: 'invalid' };

  const { username, password, next } = parsed.data;
  if (!(await checkCredentials(username, password, config))) {
    after(() => audit('login_failed', null, visitor));
    return { error: 'invalid' };
  }

  await createSession();
  after(() => audit('login', null, visitor));
  redirect(safeNext(next));
}

export async function logout() {
  await verifySession();
  const visitor = hashVisitor(clientKey(await headers()));
  await deleteSession();
  after(() => audit('logout', null, visitor));
  redirect('/admin/login');
}
