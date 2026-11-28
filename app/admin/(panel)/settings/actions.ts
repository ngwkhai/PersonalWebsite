'use server';

import { after } from 'next/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { verifySession } from '@/lib/admin/session';
import { audit } from '@/lib/admin/audit';
import { buildSnapshot, saveSnapshot } from '@/lib/admin/snapshot';
import { sendDigest } from '@/lib/admin/digest';
import { utcDay } from '@/lib/admin/format';
import { updateSettings } from '@/lib/settings';
import { hashVisitor } from '@/lib/privacy';
import { clientKey, redis } from '@/lib/rate-limit';

/**
 * Every action here verifies the session itself, records what it changed in
 * the audit log, and returns to the settings page with a `done` code the page
 * turns into a confirmation line.
 */

async function record(action: string, detail: Record<string, unknown>) {
  const visitor = hashVisitor(clientKey(await headers()));
  after(() => audit(action, detail, visitor));
}

function back(done: string, extra: Record<string, string> = {}): never {
  revalidatePath('/admin', 'layout');
  redirect(`/admin/settings?${new URLSearchParams({ done, ...extra })}`);
}

const toggle = z.object({
  key: z.enum(['chatEnabled', 'matchEnabled', 'digestEmail']),
  value: z.enum(['true', 'false']),
});

export async function setToggle(formData: FormData) {
  await verifySession();
  const parsed = toggle.safeParse({ key: formData.get('key'), value: formData.get('value') });
  if (!parsed.success) back('invalid');
  const { key, value } = parsed.data;
  await updateSettings({ [key]: value === 'true' });
  await record('setting_changed', { [key]: value === 'true' });
  back('saved');
}

export async function setBudget(formData: FormData) {
  await verifySession();
  const raw = String(formData.get('budget') ?? '')
    .trim()
    .replace(',', '.');
  if (raw === '') {
    await updateSettings({ budgetUsd: null });
    await record('setting_changed', { budgetUsd: 'default' });
    back('saved');
  }
  const budget = Number(raw);
  if (!Number.isFinite(budget) || budget < 0.1 || budget > 50) back('budget_invalid');
  await updateSettings({ budgetUsd: Math.round(budget * 100) / 100 });
  await record('setting_changed', { budgetUsd: budget });
  back('saved');
}

/** Drops every cached analysis, so the next run of each posting is fresh. */
export async function clearMatchCache() {
  await verifySession();
  if (!redis) back('no_redis');
  let cursor: string | number = 0;
  let removed = 0;
  do {
    const [next, keys]: [string | number, string[]] = await redis.scan(cursor, {
      match: 'match:*',
      count: 200,
    });
    if (keys.length > 0) removed += await redis.del(...keys);
    cursor = next;
  } while (String(cursor) !== '0');
  await record('match_cache_cleared', { removed });
  back('cache_cleared', { n: String(removed) });
}

/** Takes yesterday's snapshot now, rather than waiting for tonight's cron. */
export async function snapshotNow() {
  await verifySession();
  const snapshot = await buildSnapshot(utcDay(-1));
  await saveSnapshot(snapshot);
  await record('snapshot_taken', { day: snapshot.day });
  back(snapshot.analytics ? 'snapshot' : 'snapshot_partial');
}

/** Sends today's summary so far to CONTACT_EMAIL, quiet day or not. */
export async function sendTestDigest() {
  await verifySession();
  const snapshot = await buildSnapshot(utcDay(0));
  let outcome: string;
  try {
    outcome = await sendDigest(snapshot, { force: true });
  } catch (error) {
    console.error('[admin] test digest failed', error);
    outcome = 'failed';
  }
  await record('digest_test', { outcome });
  back(`digest_${outcome}`);
}
