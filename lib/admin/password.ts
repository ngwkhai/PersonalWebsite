import { createHash, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

/**
 * Password hashing with scrypt from node:crypto — memory-hard, and no native
 * dependency to build on Vercel.
 *
 * The stored form is `scrypt:<log2 N>:<r>:<p>:<salt>:<hash>` in base64url.
 * Colons rather than the usual `$`: Next loads .env files through
 * dotenv-expand, which would read `$15` as a variable and silently corrupt the
 * hash, locking you out with a correct password.
 */

const KEY_LENGTH = 32;
const DEFAULTS = { log2N: 15, r: 8, p: 1 };

function derive(password: string, salt: Buffer, log2N: number, r: number, p: number) {
  const N = 2 ** log2N;
  const options: ScryptOptions = { N, r, p, maxmem: 256 * N * r };
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize('NFKC'), salt, KEY_LENGTH, options, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  );
}

export async function hashPassword(password: string, params = DEFAULTS): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, params.log2N, params.r, params.p);
  return [
    'scrypt',
    params.log2N,
    params.r,
    params.p,
    salt.toString('base64url'),
    key.toString('base64url'),
  ].join(':');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split(':');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;

  const [log2N, r, p] = parts.slice(1, 4).map(Number) as [number, number, number];
  // Bounds keep a malformed env value from asking for gigabytes of memory.
  if (
    ![log2N, r, p].every(Number.isInteger) ||
    log2N < 14 ||
    log2N > 20 ||
    r < 1 ||
    r > 32 ||
    p < 1 ||
    p > 4
  ) {
    return false;
  }

  const salt = Buffer.from(parts[4]!, 'base64url');
  const expected = Buffer.from(parts[5]!, 'base64url');
  if (salt.length < 16 || expected.length !== KEY_LENGTH) return false;

  const actual = await derive(password, salt, log2N, r, p);
  return timingSafeEqual(actual, expected);
}

/** Constant-time string equality, whatever the two lengths. */
export function safeEqual(a: string, b: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

/**
 * Checks both fields, and always runs the full scrypt even when the username
 * is wrong, so the response time does not reveal which of the two was.
 */
export async function checkCredentials(
  username: string,
  password: string,
  config: { username: string; passwordHash: string },
): Promise<boolean> {
  const userOk = safeEqual(username, config.username);
  const passOk = await verifyPassword(password, config.passwordHash);
  return userOk && passOk;
}
