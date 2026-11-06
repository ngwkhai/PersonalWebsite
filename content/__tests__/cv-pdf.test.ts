import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cvFiles } from '../cv';
import { CV_HASH_FILE, cvInputsHash } from '../../scripts/cv-inputs';

const PUBLIC = join(import.meta.dirname, '..', '..', 'public');

describe('PDF CVs', () => {
  it('exist for every link the site offers', () => {
    for (const variant of Object.values(cvFiles)) {
      for (const path of Object.values(variant)) {
        expect(existsSync(join(PUBLIC, path)), `${path} is missing`).toBe(true);
      }
    }
  });

  /**
   * The full CV is generated from the website's data, so a project edit that
   * is not rebuilt would leave the PDF saying something the site no longer
   * does. Fix by running `pnpm cv` (needs Typst: `brew install typst`).
   */
  it('were built from the current CV data and projects', () => {
    const recorded = readFileSync(CV_HASH_FILE, 'utf8').trim();
    expect(recorded, 'the PDFs are stale: run `pnpm cv`').toBe(cvInputsHash());
  });
});
