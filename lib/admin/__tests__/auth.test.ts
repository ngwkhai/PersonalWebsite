import { describe, expect, it } from 'vitest';
import { adminConfig, safeNext } from '../config';
import { checkCredentials, hashPassword, verifyPassword } from '../password';
import { signSession, verifySessionToken } from '../token';

// The cheapest parameters verifyPassword accepts, so the suite stays fast.
const FAST = { log2N: 14, r: 8, p: 1 };

async function envFor(password: string, overrides: Record<string, string> = {}) {
  return {
    ADMIN_USERNAME: 'khai',
    ADMIN_PASSWORD_HASH: await hashPassword(password, FAST),
    SESSION_SECRET: 'x'.repeat(40),
    ...overrides,
  } as unknown as NodeJS.ProcessEnv;
}

describe('password hashing', () => {
  it('verifies the password it hashed and nothing else', async () => {
    const hash = await hashPassword('correct horse battery', FAST);
    expect(hash).toMatch(/^scrypt:14:8:1:[\w-]+:[\w-]+$/);
    expect(await verifyPassword('correct horse battery', hash)).toBe(true);
    expect(await verifyPassword('correct horse batterY', hash)).toBe(false);
  });

  it('never contains a dollar sign, which dotenv-expand would corrupt', async () => {
    expect(await hashPassword('p@$$word-long-enough', FAST)).not.toContain('$');
  });

  it('salts every hash', async () => {
    expect(await hashPassword('same password', FAST)).not.toBe(
      await hashPassword('same password', FAST),
    );
  });

  it('rejects malformed or out-of-bounds stored values instead of throwing', async () => {
    for (const stored of [
      '',
      'plain',
      'scrypt:14:8:1:abc',
      'bcrypt:14:8:1:a:b',
      'scrypt:30:8:1:AAAAAAAAAAAAAAAAAAAAAA:AAAA',
    ]) {
      expect(await verifyPassword('anything', stored)).toBe(false);
    }
  });

  it('requires both the username and the password', async () => {
    const config = { username: 'khai', passwordHash: await hashPassword('right password', FAST) };
    expect(await checkCredentials('khai', 'right password', config)).toBe(true);
    expect(await checkCredentials('admin', 'right password', config)).toBe(false);
    expect(await checkCredentials('khai', 'wrong password', config)).toBe(false);
  });
});

describe('admin config', () => {
  it('stays off until every variable is set and the secret is long enough', async () => {
    expect(adminConfig({} as unknown as NodeJS.ProcessEnv)).toBeNull();
    expect(adminConfig(await envFor('pw', { SESSION_SECRET: 'short' }))).toBeNull();
    expect(adminConfig(await envFor('pw', { ADMIN_PASSWORD_HASH: 'plaintext' }))).toBeNull();
    expect(adminConfig(await envFor('pw'))).not.toBeNull();
  });
});

describe('session tokens', () => {
  it('accepts its own token and refuses a forged or stale one', async () => {
    const config = adminConfig(await envFor('pw'))!;
    const token = await signSession(config);
    expect(await verifySessionToken(token, config)).toBe(true);

    const otherSecret = adminConfig(await envFor('pw', { SESSION_SECRET: 'y'.repeat(40) }))!;
    expect(await verifySessionToken(token, otherSecret)).toBe(false);

    expect(await verifySessionToken(token, config, Date.now() + 9 * 3600 * 1000)).toBe(false);
    expect(await verifySessionToken(undefined, config)).toBe(false);
    expect(await verifySessionToken(token, null)).toBe(false);
  });

  it('is invalidated by changing the password', async () => {
    const before = adminConfig(await envFor('old password'))!;
    const after = adminConfig(await envFor('new password'))!;
    expect(await verifySessionToken(await signSession(before), after)).toBe(false);
  });
});

describe('safeNext', () => {
  it('only follows admin paths', () => {
    expect(safeNext('/admin/chats')).toBe('/admin/chats');
    expect(safeNext('/admin')).toBe('/admin');
    for (const value of [
      'https://evil.example',
      '//evil.example',
      '/en',
      '/admin/login',
      '/adminx',
      '/admin/../en',
      null,
      undefined,
    ]) {
      expect(safeNext(value)).toBe('/admin');
    }
  });
});
