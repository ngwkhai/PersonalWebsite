import { createHash } from 'node:crypto';

export const SESSION_COOKIE = 'admin_session';
export const SESSION_HOURS = 8;

export type AdminConfig = {
  username: string;
  passwordHash: string;
  secret: Uint8Array;
  /**
   * Changes whenever the username or password does. Sessions carry it, so
   * rotating the password signs out every browser that held the old one.
   */
  fingerprint: string;
};

/**
 * The admin is off until all three variables are set and the secret is long
 * enough to sign with. There is no default credential to forget to change.
 */
export function adminConfig(env: NodeJS.ProcessEnv = process.env): AdminConfig | null {
  const username = env.ADMIN_USERNAME?.trim();
  const passwordHash = env.ADMIN_PASSWORD_HASH?.trim();
  const secret = env.SESSION_SECRET?.trim();

  if (!username || !passwordHash?.startsWith('scrypt:') || !secret || secret.length < 32) {
    return null;
  }

  return {
    username,
    passwordHash,
    secret: new TextEncoder().encode(secret),
    fingerprint: createHash('sha256')
      .update(`${username}\n${passwordHash}`)
      .digest('base64url')
      .slice(0, 16),
  };
}

/**
 * Where to go after signing in. Only an admin path is accepted: anything else
 * in `next` would make the login page an open redirect.
 */
export function safeNext(value: string | null | undefined): string {
  return value && /^\/admin(\/[\w-]+)*\/?$/.test(value) && !value.startsWith('/admin/login')
    ? value
    : '/admin';
}
