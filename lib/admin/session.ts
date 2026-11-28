import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { adminConfig, SESSION_COOKIE, SESSION_HOURS } from './config';
import { signSession, verifySessionToken } from './token';

const cookieOptions = {
  httpOnly: true,
  // Plain http on localhost would otherwise drop the cookie in some browsers.
  secure: process.env.NODE_ENV === 'production',
  // Lax, not Strict: Strict drops the cookie on any navigation that starts on
  // another site, so the link in the daily digest email would always land on
  // the sign-in page. Lax still withholds it from cross-site POSTs, and server
  // actions check the Origin header on top of that.
  sameSite: 'lax' as const,
  // Sent to admin pages only, never with a visitor-facing request.
  path: '/admin',
};

export async function createSession() {
  const config = adminConfig();
  if (!config) throw new Error('Admin is not configured');
  (await cookies()).set(SESSION_COOKIE, await signSession(config), {
    ...cookieOptions,
    maxAge: SESSION_HOURS * 3600,
  });
}

export async function deleteSession() {
  (await cookies()).delete({ name: SESSION_COOKIE, path: cookieOptions.path });
}

export async function hasSession(): Promise<boolean> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return verifySessionToken(token, adminConfig());
}

/**
 * The real authorisation check. proxy.ts only redirects early; every admin
 * page, server action and route handler calls this, because a check that
 * lives only in the proxy is one matcher change away from not running.
 */
export const verifySession = cache(async () => {
  if (!(await hasSession())) redirect('/admin/login');
  return { user: 'admin' as const };
});
