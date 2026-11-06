/**
 * Builds the PDF CVs in cv/ into public/cv/.
 *
 * The one-page CVs (cv/en.typ, cv/vi.typ) are written by hand: choosing what
 * fits on a page is an editorial call. The full CVs are generated: this script
 * exports everything the website says (content/cv.ts, content/achievements.ts
 * and every project's frontmatter) to cv/data/<locale>.json, and
 * cv/full.typ lays it out. A change on the website reaches the full CV on the
 * next `pnpm cv`, so the two cannot drift apart.
 *
 * Only the bundled fonts are used (--ignore-system-fonts), so the PDF is the
 * same on every machine. Requires the Typst CLI: `brew install typst`.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { profile, education, experience, leadership, skills } from '../content/cv';
import type { Institution } from '../content/cv';
import { achievementsByDate } from '../content/achievements';
import projectsJson from '../.velite/projects.json' with { type: 'json' };
import { CV_HASH_FILE, cvInputsHash } from './cv-inputs';

type Locale = 'en' | 'vi';

const ROOT = join(import.meta.dirname, '..');
const OUT = join(ROOT, 'public', 'cv');
const DATA = join(ROOT, 'cv', 'data');
/** The address printed on the CV, not the deployment's own URL. */
const SITE = 'https://ngwkhai.com';

/** Source in cv/ → published file. */
const CVS: Record<string, string> = {
  'en.typ': 'Nguyen-Dinh-Khai-CV-en.pdf',
  'vi.typ': 'Nguyen-Dinh-Khai-CV-vi.pdf',
  'en-full.typ': 'Nguyen-Dinh-Khai-CV-en-full.pdf',
  'vi-full.typ': 'Nguyen-Dinh-Khai-CV-vi-full.pdf',
};

interface RawProject {
  slug: string;
  locale: string;
  title: string;
  year: number;
  order: number;
  live?: boolean;
  role: string;
  summary: string;
  points: string[];
  metrics: { label: string; value: string; note?: string }[];
  stack: string[];
  repo?: string;
  demo?: string;
  paper?: string;
}

const MONTHS_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** "2026-05" → "May 2026" or "05/2026"; a bare year stays a year. */
function month(iso: string, locale: Locale): string {
  const [year, m] = iso.split('-');
  if (!m) return year!;
  return locale === 'vi' ? `${m}/${year}` : `${MONTHS_EN[Number(m) - 1]} ${year}`;
}

/**
 * content/cv.ts keeps organisation names in English only, since the website
 * shows them that way. A Vietnamese CV names Vietnamese institutions in
 * Vietnamese; company names stay as they are.
 */
const NAMES_VI: Record<string, string> = {
  'VNU University of Engineering and Technology':
    'Trường Đại học Công nghệ, Đại học Quốc gia Hà Nội',
  'University of Engineering and Technology': 'Trường Đại học Công nghệ',
  'Institute for Artificial Intelligence': 'Viện Trí tuệ Nhân tạo',
  'Thai Nguyen Province': 'tỉnh Thái Nguyên',
};
const named = (name: string, locale: Locale) => (locale === 'vi' ? (NAMES_VI[name] ?? name) : name);

const present = (locale: Locale) => (locale === 'vi' ? 'Hiện tại' : 'Present');

/**
 * Consecutive roles at one organisation become one employer. With a single
 * role the dates sit on the employer; with several they sit on each role.
 */
function employers(items: readonly Institution[], locale: Locale) {
  const groups: Institution[][] = [];
  for (const item of items) {
    const last = groups.at(-1);
    if (last && last[0]!.organisation === item.organisation) last.push(item);
    else groups.push([item]);
  }
  return groups.map((roles) => {
    const single = roles.length === 1;
    const span = (item: Institution) => ({
      start: month(item.start, locale),
      end: item.end ? month(item.end, locale) : present(locale),
    });
    return {
      organisation: named(roles[0]!.organisation, locale),
      ...(single ? span(roles[0]!) : { start: null, end: null }),
      roles: roles.map((role) => ({
        title: role.role[locale],
        ...(single ? { start: null, end: null } : span(role)),
        lines: role.detail.map((line) => line[locale]),
      })),
    };
  });
}

function exportData(locale: Locale) {
  const projects = (projectsJson as RawProject[])
    .filter((p) => p.locale === locale)
    // Deployed products first, as on the website, then by the site's order.
    .sort((a, b) => Number(Boolean(b.live)) - Number(Boolean(a.live)) || a.order - b.order)
    .map((p) => ({
      title: p.title,
      year: String(p.year),
      role: p.role,
      summary: p.summary,
      points: p.points,
      metrics: p.metrics.map((m) => ({ label: m.label, value: m.value, note: m.note ?? null })),
      stack: p.stack,
      demo: p.live ? (p.demo ?? null) : null,
      repo: p.repo ?? null,
      paper: p.paper ?? null,
      page: `${SITE}/${locale}/projects/${p.slug}`,
    }));

  return {
    name: locale === 'vi' ? profile.nameVi : profile.name,
    bio: profile.bio[locale],
    work: employers(
      experience.filter((item) => item.kind !== 'research'),
      locale,
    ),
    research: employers(
      experience.filter((item) => item.kind === 'research'),
      locale,
    ),
    leadership: employers(leadership, locale),
    education: education.map((item) => ({
      organisation: named(item.organisation, locale),
      degree: item.role[locale],
      start: month(item.start, locale),
      end: item.end ? month(item.end, locale) : present(locale),
      detail: item.detail.map((line) => line[locale]),
    })),
    skills: skills.map((group) => ({ label: group.label[locale], items: group.items })),
    achievements: achievementsByDate.map((item) => ({
      title: item.title[locale],
      issuer: named(item.issuer, locale),
      date: month(item.date, locale),
    })),
    projects,
  };
}

try {
  execFileSync('typst', ['--version'], { stdio: 'ignore' });
} catch {
  console.error('[cv] Typst is not installed. Install it with `brew install typst`.');
  process.exit(1);
}

mkdirSync(DATA, { recursive: true });
for (const locale of ['en', 'vi'] as const) {
  writeFileSync(join(DATA, `${locale}.json`), JSON.stringify(exportData(locale), null, 2));
}

mkdirSync(OUT, { recursive: true });
for (const [source, target] of Object.entries(CVS)) {
  execFileSync(
    'typst',
    [
      'compile',
      '--font-path',
      join(ROOT, 'cv', 'fonts'),
      '--ignore-system-fonts',
      join(ROOT, 'cv', source),
      join(OUT, target),
    ],
    { stdio: 'inherit' },
  );
  console.log(`[cv] ${source} → public/cv/${target}`);
}

// Recorded last, so a failed compile never marks the PDFs as current.
writeFileSync(CV_HASH_FILE, `${cvInputsHash()}\n`);
console.log('[cv] recorded the input fingerprint in cv/inputs.sha256');
