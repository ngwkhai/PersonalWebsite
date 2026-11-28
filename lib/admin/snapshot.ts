import 'server-only';
import { sql } from 'drizzle-orm';
import { db, schema } from '@/lib/db';
import { visitsBy, visitsTotal, type Dimension } from './analytics';
import { activityTotals, eventCounts } from './queries';

/**
 * One day, summarised: Vercel Web Analytics for it (which Hobby only keeps for
 * a month) alongside the day's totals from the activity log. Counts only, no
 * visitor content, so snapshots outlive the 90-day retention and become the
 * long-run record the admin downloads.
 */
export type Snapshot = {
  day: string;
  analytics: {
    pageviews: number;
    visitors: number;
    pages: { key: string | null; pageviews: number; visitors: number }[];
    referrers: { key: string | null; pageviews: number; visitors: number }[];
    countries: { key: string | null; pageviews: number; visitors: number }[];
    devices: { key: string | null; pageviews: number; visitors: number }[];
  } | null;
  /** Why analytics is null, when it is. */
  analyticsError?: string;
  activity: Awaited<ReturnType<typeof activityTotals>>;
  events: { name: string; total: number; visitors: number }[];
};

export async function buildSnapshot(day: string): Promise<Snapshot> {
  const dims: Dimension[] = ['requestPath', 'referrerHostname', 'country', 'deviceType'];
  const [total, breakdowns, activity, events] = await Promise.all([
    visitsTotal(day, day),
    Promise.all(dims.map((dim) => visitsBy(dim, day, day, 20))),
    activityTotals(day, day),
    eventCounts(day, day),
  ]);

  let analytics: Snapshot['analytics'] = null;
  let analyticsError: string | undefined;
  if (total.ok && breakdowns.every((b) => b.ok)) {
    const [pages, referrers, countries, devices] = breakdowns.map((b) => (b.ok ? b.data : []));
    analytics = {
      ...total.data,
      pages: pages!,
      referrers: referrers!,
      countries: countries!,
      devices: devices!,
    };
  } else {
    const failed = [total, ...breakdowns].find((r) => !r.ok);
    analyticsError = failed && !failed.ok ? (failed.message ?? failed.reason) : 'unknown';
  }

  return { day, analytics, analyticsError, activity, events };
}

/** Writes the day's snapshot, replacing one already taken for that day. */
export async function saveSnapshot(snapshot: Snapshot) {
  if (!db) return;
  await db
    .insert(schema.dailySnapshots)
    .values({ day: snapshot.day, data: snapshot })
    .onConflictDoUpdate({
      target: schema.dailySnapshots.day,
      set: { data: snapshot, createdAt: sql`now()` },
    });
}
