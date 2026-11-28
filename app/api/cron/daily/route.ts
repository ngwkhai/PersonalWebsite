import { safeEqual } from '@/lib/admin/password';
import { purgeExpired } from '@/lib/admin/retention';
import { logError } from '@/lib/log';

export const maxDuration = 60;

/**
 * The one daily job (Vercel Hobby runs crons at most once a day). Today it
 * enforces retention; the daily snapshot and the optional digest email join it
 * in the next phase.
 *
 * Vercel sends CRON_SECRET as a bearer token. Without the secret configured
 * the route refuses everything, so it can never be triggered by a stranger.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get('authorization') ?? '';
  if (!secret || !safeEqual(given, `Bearer ${secret}`)) {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }

  try {
    const purged = await purgeExpired();
    return Response.json({ ok: true, purged });
  } catch (error) {
    console.error('[cron] daily failed', error);
    await logError('cron', error);
    return Response.json({ error: 'failed' }, { status: 500 });
  }
}
