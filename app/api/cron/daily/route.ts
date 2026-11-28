import { safeEqual } from '@/lib/admin/password';
import { purgeExpired } from '@/lib/admin/retention';
import { buildSnapshot, saveSnapshot } from '@/lib/admin/snapshot';
import { sendDigest } from '@/lib/admin/digest';
import { utcDay } from '@/lib/admin/format';
import { getSettings } from '@/lib/settings';
import { logError } from '@/lib/log';

export const maxDuration = 60;

/**
 * The one daily job (Vercel Hobby runs crons at most once a day), at 19:00
 * UTC, when yesterday's UTC day is long finished:
 *
 *   1. snapshot yesterday — Vercel Analytics plus the activity totals;
 *   2. delete visitor content past its retention;
 *   3. email the summary, if switched on in the admin and anything happened.
 *
 * Each step runs whatever the others did, so one failure costs one step.
 * Vercel sends CRON_SECRET as a bearer token; without it configured, every
 * request is refused.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get('authorization') ?? '';
  if (!secret || !safeEqual(given, `Bearer ${secret}`)) {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }

  const day = utcDay(-1);
  const report: Record<string, unknown> = { day };

  const step = async <T>(name: string, run: () => Promise<T>) => {
    try {
      report[name] = await run();
    } catch (error) {
      console.error(`[cron] ${name} failed`, error);
      report[name] = { error: (error as Error).message };
      await logError('cron', error);
    }
  };

  let snapshot: Awaited<ReturnType<typeof buildSnapshot>> | null = null;
  await step('snapshot', async () => {
    snapshot = await buildSnapshot(day);
    await saveSnapshot(snapshot);
    return snapshot.analytics ? 'saved' : `saved without analytics: ${snapshot.analyticsError}`;
  });
  await step('purged', purgeExpired);
  await step('digest', async () => {
    if (!(await getSettings()).digestEmail) return 'off';
    return snapshot ? sendDigest(snapshot) : 'no snapshot';
  });

  const failed = Object.values(report).some(
    (value) => typeof value === 'object' && value !== null && 'error' in value,
  );
  return Response.json({ ok: !failed, ...report }, { status: failed ? 500 : 200 });
}
