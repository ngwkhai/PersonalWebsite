import 'server-only';

/**
 * Vercel Web Analytics, read through its REST API.
 *
 * Hobby keeps a month of data, which is why the admin offers 7 and 30 days
 * and the daily cron copies each day into daily_snapshots. Responses are
 * cached for ten minutes: the dashboard does not need fresher numbers than
 * that, and every view would otherwise be several API calls.
 */

export type Visits = { pageviews: number; visitors: number };
export type Result<T> =
  { ok: true; data: T } | { ok: false; reason: 'unconfigured' | 'error'; message?: string };

export type Dimension = 'requestPath' | 'referrerHostname' | 'country' | 'deviceType';

const BASE = 'https://api.vercel.com/v1/query/web-analytics/visits';

export function analyticsConfigured() {
  return Boolean(process.env.VERCEL_TOKEN?.trim() && process.env.VERCEL_PROJECT_ID?.trim());
}

async function query<T>(
  endpoint: 'count' | 'aggregate',
  params: Record<string, string>,
): Promise<Result<T>> {
  const token = process.env.VERCEL_TOKEN?.trim();
  const projectId = process.env.VERCEL_PROJECT_ID?.trim();
  if (!token || !projectId) return { ok: false, reason: 'unconfigured' };

  const search = new URLSearchParams({ projectId, ...params });
  const teamId = process.env.VERCEL_TEAM_ID?.trim();
  if (teamId) search.set('teamId', teamId);

  try {
    const response = await fetch(`${BASE}/${endpoint}?${search}`, {
      headers: { Authorization: `Bearer ${token}` },
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      const body = await response.text().catch(() => '');
      return {
        ok: false,
        reason: 'error',
        message: `HTTP ${response.status} ${body.slice(0, 160)}`,
      };
    }
    const json = (await response.json()) as { data: T };
    return { ok: true, data: json.data };
  } catch (error) {
    return { ok: false, reason: 'error', message: (error as Error).message.slice(0, 160) };
  }
}

export async function visitsTotal(since: string, until: string): Promise<Result<Visits>> {
  const result = await query<Partial<Visits>>('count', { since, until });
  return result.ok
    ? {
        ok: true,
        data: { pageviews: result.data.pageviews ?? 0, visitors: result.data.visitors ?? 0 },
      }
    : result;
}

export async function visitsByDay(
  since: string,
  until: string,
): Promise<Result<({ day: string } & Visits)[]>> {
  const result = await query<({ timestamp: string } & Visits)[]>('aggregate', {
    since,
    until,
    by: 'day',
    limit: '100',
  });
  return result.ok
    ? {
        ok: true,
        data: result.data.map((row) => ({
          day: row.timestamp.slice(0, 10),
          pageviews: row.pageviews ?? 0,
          visitors: row.visitors ?? 0,
        })),
      }
    : result;
}

export async function visitsBy(
  dimension: Dimension,
  since: string,
  until: string,
  limit = 8,
): Promise<Result<({ key: string | null } & Visits)[]>> {
  const result = await query<(Record<string, unknown> & Visits)[]>('aggregate', {
    since,
    // Without a time granularity the API reads a bare date as roughly its
    // first hour, silently dropping most of the last day. The end of that
    // day, spelled out, keeps the window whole.
    until: `${until}T23:59:59.999Z`,
    by: dimension,
    limit: String(limit),
  });
  return result.ok
    ? {
        ok: true,
        data: result.data.map((row) => ({
          key: typeof row[dimension] === 'string' ? (row[dimension] as string) : null,
          pageviews: row.pageviews ?? 0,
          visitors: row.visitors ?? 0,
        })),
      }
    : result;
}
