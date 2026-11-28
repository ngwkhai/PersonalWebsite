import 'server-only';
import { sql, type SQL } from 'drizzle-orm';
import { db } from '@/lib/db';
import type { Snapshot } from './snapshot';

/**
 * Everything in a date range, table by table, for the admin's download.
 * Visitor ids are already HMACs; nothing here is more identifying than what
 * the admin pages show.
 */

const within = (column: SQL, since: string, until: string) =>
  sql`${column} >= ${since}::date and ${column} < (${until}::date + 1)`;

async function rows(query: SQL) {
  if (!db) return [];
  return (await db.execute<Record<string, unknown>>(query)).rows;
}

export async function exportTables(since: string, until: string) {
  const [snapshots, sessions, turns, feedback, matches, contacts, events] = await Promise.all([
    rows(
      sql`select day::text, data from daily_snapshots where day between ${since}::date and ${until}::date order by day`,
    ),
    rows(
      sql`select * from chat_sessions where ${within(sql`started_at`, since, until)} order by started_at`,
    ),
    rows(
      sql`select * from chat_turns where ${within(sql`created_at`, since, until)} order by created_at`,
    ),
    rows(
      sql`select * from feedback where ${within(sql`created_at`, since, until)} order by created_at`,
    ),
    rows(
      sql`select * from match_runs where ${within(sql`created_at`, since, until)} order by created_at`,
    ),
    rows(
      sql`select * from contact_messages where ${within(sql`created_at`, since, until)} order by created_at`,
    ),
    rows(
      sql`select * from events where ${within(sql`created_at`, since, until)} order by created_at`,
    ),
  ]);

  // The daily table, flattened so it opens as a readable sheet; the full
  // snapshot stays alongside as JSON for anything the columns leave out.
  const daily = snapshots.map((row) => {
    const data = row.data as Snapshot;
    return {
      day: row.day,
      visitors: data.analytics?.visitors ?? null,
      pageviews: data.analytics?.pageviews ?? null,
      chat_sessions: data.activity.chatSessions,
      chat_turns: data.activity.chatTurns,
      matches: data.activity.matches,
      contacts: data.activity.contacts,
      errors: data.activity.errors,
      disliked: data.activity.disliked,
      ai_cost_usd: data.activity.aiCost,
      top_pages:
        data.analytics?.pages
          .slice(0, 5)
          .map((p) => `${p.key} (${p.visitors})`)
          .join('; ') ?? null,
      top_referrers:
        data.analytics?.referrers
          .slice(0, 5)
          .map((r) => `${r.key ?? 'direct'} (${r.visitors})`)
          .join('; ') ?? null,
      snapshot: data,
    };
  });

  return {
    daily,
    chat_sessions: sessions,
    chat_turns: turns,
    feedback,
    match_runs: matches,
    contact_messages: contacts,
    events,
  };
}

export async function snapshotCoverage() {
  const [row] = await rows(
    sql`select min(day)::text as first, max(day)::text as last, count(*)::int as days from daily_snapshots`,
  );
  return row as { first: string | null; last: string | null; days: number } | undefined;
}
