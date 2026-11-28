import { describe, expect, it } from 'vitest';
import { deviceFrom, hashVisitor, referrerHost } from '../privacy';

describe('hashVisitor', () => {
  it('is stable per secret and never the address itself', () => {
    const id = hashVisitor('203.0.113.7', 'secret-a');
    expect(id).toMatch(/^[0-9a-f]{16}$/);
    expect(hashVisitor('203.0.113.7', 'secret-a')).toBe(id);
    expect(hashVisitor('203.0.113.7', 'secret-b')).not.toBe(id);
  });

  it('stores nothing without a secret or an address', () => {
    expect(hashVisitor('203.0.113.7', '')).toBeNull();
    expect(hashVisitor('anonymous', 'secret')).toBeNull();
    expect(hashVisitor(null, 'secret')).toBeNull();
  });
});

describe('deviceFrom', () => {
  it('sorts user agents into four coarse groups', () => {
    expect(deviceFrom('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148')).toBe(
      'mobile',
    );
    expect(deviceFrom('Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)')).toBe('tablet');
    expect(deviceFrom('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Safari/605.1.15')).toBe(
      'desktop',
    );
    expect(deviceFrom('Googlebot/2.1 (+http://www.google.com/bot.html)')).toBe('bot');
    expect(deviceFrom(null)).toBeNull();
  });
});

describe('referrerHost', () => {
  it('keeps the referring site and drops self-referrals', () => {
    expect(referrerHost('https://www.linkedin.com/in/someone')).toBe('linkedin.com');
    expect(referrerHost('https://ngwkhai.dev/en', 'ngwkhai.dev')).toBeNull();
    expect(referrerHost('not a url')).toBeNull();
    expect(referrerHost(null)).toBeNull();
  });
});
