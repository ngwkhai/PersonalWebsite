import { SignJWT, jwtVerify } from 'jose';
import { SESSION_HOURS, type AdminConfig } from './config';

/**
 * Stateless session tokens. Kept free of `server-only` and `next/headers` so
 * proxy.ts can verify a token too — and so it can be unit tested.
 */

const ISSUER = 'admin';

export function signSession(config: AdminConfig, now = Date.now()) {
  const issuedAt = Math.floor(now / 1000);
  return new SignJWT({ v: config.fingerprint })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject('admin')
    .setIssuer(ISSUER)
    .setIssuedAt(issuedAt)
    .setExpirationTime(issuedAt + SESSION_HOURS * 3600)
    .sign(config.secret);
}

export async function verifySessionToken(
  token: string | undefined,
  config: AdminConfig | null,
  now = Date.now(),
): Promise<boolean> {
  if (!token || !config) return false;
  try {
    const { payload } = await jwtVerify(token, config.secret, {
      algorithms: ['HS256'],
      issuer: ISSUER,
      subject: 'admin',
      currentDate: new Date(now),
    });
    return payload.v === config.fingerprint;
  } catch {
    return false;
  }
}
