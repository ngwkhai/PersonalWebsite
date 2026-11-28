import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { toCsv } from '../csv';
import { crc32, zip } from '../zip';

describe('toCsv', () => {
  it('quotes what needs quoting and writes objects as JSON', () => {
    const csv = toCsv([{ a: 'plain', b: 'has, comma', c: 'say "hi"', d: { x: 1 }, e: null }]);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv).toContain('a,b,c,d,e\r\n');
    expect(csv).toContain('plain,"has, comma","say ""hi""","{""x"":1}",\r\n');
  });

  it('defuses formulas a visitor typed', () => {
    expect(toCsv([{ q: '=HYPERLINK("http://evil")' }])).toContain(`"'=HYPERLINK(""http://evil"")"`);
    expect(toCsv([{ q: '-1' }])).toContain("'-1");
  });

  it('keeps Vietnamese text intact', () => {
    expect(toCsv([{ q: 'Khải đã làm dự án nào?' }])).toContain('Khải đã làm dự án nào?');
  });
});

describe('zip', () => {
  it('computes the standard CRC-32', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });

  it('writes an archive that unzip reads back byte for byte', () => {
    const dir = mkdtempSync(join(tmpdir(), 'zip-test-'));
    const archive = join(dir, 'out.zip');
    writeFileSync(
      archive,
      zip([
        { name: 'a.csv', data: toCsv([{ q: 'Xin chào' }]) },
        { name: 'nested/b.json', data: '{"ok":true}' },
      ]),
    );
    const listing = execFileSync('unzip', ['-l', archive], { encoding: 'utf8' });
    expect(listing).toContain('a.csv');
    execFileSync('unzip', ['-q', archive, '-d', join(dir, 'x')]);
    expect(readFileSync(join(dir, 'x', 'a.csv'), 'utf8')).toContain('Xin chào');
    expect(readFileSync(join(dir, 'x', 'nested', 'b.json'), 'utf8')).toBe('{"ok":true}');
  });
});
