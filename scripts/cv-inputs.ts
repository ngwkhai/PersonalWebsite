/**
 * A fingerprint of everything the PDF CVs are built from. `pnpm cv` records
 * it in cv/inputs.sha256 next to the PDFs it writes; a unit test recomputes
 * it, so editing the CV data or a project without rebuilding fails CI rather
 * than publishing a PDF that disagrees with the website.
 *
 * Hashes the sources rather than the PDFs, so the check needs no Typst.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = join(import.meta.dirname, '..');

export const CV_HASH_FILE = join(ROOT, 'cv', 'inputs.sha256');

function files(dir: string, keep: (name: string) => boolean): string[] {
  return readdirSync(join(ROOT, dir), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && keep(entry.name))
    .map((entry) => relative(ROOT, join(entry.parentPath, entry.name)));
}

export function cvInputsHash(): string {
  const paths = [
    ...files('cv', (name) => /\.(typ|svg|ttf)$/.test(name)),
    ...files('content/projects', (name) => name.endsWith('.mdx')),
    'content/cv.ts',
    'content/achievements.ts',
    'scripts/build-cv.ts',
  ].sort();

  const hash = createHash('sha256');
  for (const path of paths) {
    hash.update(path.replaceAll('\\', '/'));
    hash.update('\0');
    hash.update(readFileSync(join(ROOT, path)));
    hash.update('\0');
  }
  return hash.digest('hex');
}
