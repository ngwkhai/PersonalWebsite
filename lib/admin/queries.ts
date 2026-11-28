import 'server-only';
import { sql, type SQL } from 'drizzle-orm';
import { db } from '@/lib/db';

/**
 * Every read the admin makes. Pages call verifySession() before any of these;
 * nothing here is reachable from the public site.
 *
 * Windows are whole UTC days, `until` inclusive.
 */

export const PAGE_SIZE = 25;

const window = (column: SQL, since: string, until: string) =>
  sql`${column} >= ${since}::date and ${column} < (${until}::date + 1)`;

async function rows<T>(query: SQL): Promise<T[]> {
  if (!db) return [];
  const result = await db.execute<T & Record<string, unknown>>(query);
  return result.rows as T[];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string) => UUID.test(value);

/* ── Overview ──────────────────────────────────────────────────────────── */

export type Totals = {
  chatSessions: number;
  chatTurns: number;
  matches: number;
  contacts: number;
  errors: number;
  disliked: number;
  aiCost: number;
};

export async function activityTotals(since: string, until: string): Promise<Totals> {
  const [row] = await rows<Totals>(sql`
    select
      (select count(*) from chat_sessions where ${window(sql`started_at`, since, until)})::int as "chatSessions",
      (select count(*) from chat_turns where ${window(sql`created_at`, since, until)})::int as "chatTurns",
      (select count(*) from match_runs where ${window(sql`created_at`, since, until)})::int as "matches",
      (select count(*) from contact_messages where ${window(sql`created_at`, since, until)})::int as "contacts",
      (select count(*) from app_errors where ${window(sql`created_at`, since, until)})::int as "errors",
      (select count(*) from feedback where rating = -1 and ${window(sql`created_at`, since, until)})::int as "disliked",
      (
        coalesce((select sum(cost_usd) from chat_turns where ${window(sql`created_at`, since, until)}), 0)
        + coalesce((select sum(cost_usd) from match_runs where ${window(sql`created_at`, since, until)}), 0)
      )::float8 as "aiCost"
  `);
  return (
    row ?? {
      chatSessions: 0,
      chatTurns: 0,
      matches: 0,
      contacts: 0,
      errors: 0,
      disliked: 0,
      aiCost: 0,
    }
  );
}

export type DayActivity = { day: string; chatSessions: number; matches: number };

export async function activityByDay(since: string, until: string): Promise<DayActivity[]> {
  return rows<DayActivity>(sql`
    with days as (
      select generate_series(${since}::date, ${until}::date, interval '1 day')::date as day
    )
    select
      to_char(days.day, 'YYYY-MM-DD') as day,
      (select count(*) from chat_sessions where (started_at at time zone 'UTC')::date = days.day)::int as "chatSessions",
      (select count(*) from match_runs where (created_at at time zone 'UTC')::date = days.day)::int as "matches"
    from days
    order by days.day
  `);
}

export type Activity = {
  kind: 'chat' | 'match' | 'contact';
  id: string;
  at: string;
  summary: string;
  detail: string | null;
};

/** The newest things that happened, across the three logs. */
export async function recentActivity(limit = 8): Promise<Activity[]> {
  return rows<Activity>(sql`
    (select 'chat' as kind, s.id, s.last_at as at,
       coalesce((select question from chat_turns t where t.session_id = s.id order by t.created_at limit 1), '') as summary,
       s.turns || ' lượt' as detail
     from chat_sessions s order by s.last_at desc limit ${limit})
    union all
    (select 'match', id::text, created_at, left(regexp_replace(jd, '\\s+', ' ', 'g'), 140),
       case when score is null then status else score || '%' end
     from match_runs order by created_at desc limit ${limit})
    union all
    (select 'contact', id::text, created_at, name || ' — ' || left(message, 120), email
     from contact_messages order by created_at desc limit ${limit})
    order by at desc
    limit ${limit}
  `);
}

/* ── Notifications ─────────────────────────────────────────────────────── */

export type Unseen = { chats: number; matches: number; inbox: number; system: number };

export async function unseenCounts(seen: Record<keyof Unseen, number>): Promise<Unseen> {
  const at = (key: keyof Unseen) => new Date(seen[key] || 0).toISOString();
  const [row] = await rows<Unseen>(sql`
    select
      (select count(*) from chat_sessions where started_at > ${at('chats')}::timestamptz)::int as chats,
      (select count(*) from match_runs where created_at > ${at('matches')}::timestamptz)::int as matches,
      (select count(*) from contact_messages where created_at > ${at('inbox')}::timestamptz)::int as inbox,
      (select count(*) from app_errors where created_at > ${at('system')}::timestamptz)::int as system
  `);
  return row ?? { chats: 0, matches: 0, inbox: 0, system: 0 };
}

/* ── Conversations ─────────────────────────────────────────────────────── */

export type ChatFlag = 'disliked' | 'issue' | 'unsourced' | 'long';

export type ChatRow = {
  id: string;
  locale: string;
  country: string | null;
  device: string | null;
  startedAt: string;
  lastAt: string;
  turns: number;
  costUsd: number;
  firstQuestion: string | null;
  disliked: boolean;
  liked: boolean;
  hasIssue: boolean;
  unsourced: boolean;
};

export async function listChats(options: {
  page: number;
  locale?: string;
  flag?: ChatFlag;
  q?: string;
}): Promise<{ rows: ChatRow[]; total: number }> {
  const conditions: SQL[] = [sql`true`];
  if (options.locale) conditions.push(sql`s.locale = ${options.locale}`);
  if (options.q) {
    const like = `%${options.q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
    conditions.push(
      sql`exists (select 1 from chat_turns t where t.session_id = s.id and (t.question ilike ${like} or t.answer ilike ${like}))`,
    );
  }
  if (options.flag === 'disliked')
    conditions.push(
      sql`exists (select 1 from feedback f where f.session_id = s.id and f.rating = -1)`,
    );
  if (options.flag === 'issue')
    conditions.push(
      sql`exists (select 1 from chat_turns t where t.session_id = s.id and t.status <> 'ok')`,
    );
  if (options.flag === 'unsourced')
    conditions.push(
      sql`exists (select 1 from chat_turns t where t.session_id = s.id and t.status = 'ok' and coalesce(jsonb_array_length(t.sources), 0) = 0)`,
    );
  if (options.flag === 'long') conditions.push(sql`s.turns >= 5`);
  const where = sql.join(conditions, sql` and `);

  const [list, count] = await Promise.all([
    rows<ChatRow>(sql`
      select s.id, s.locale, s.country, s.device, s.started_at as "startedAt", s.last_at as "lastAt",
        s.turns, s.cost_usd as "costUsd",
        (select question from chat_turns t where t.session_id = s.id order by t.created_at limit 1) as "firstQuestion",
        exists (select 1 from feedback f where f.session_id = s.id and f.rating = -1) as disliked,
        exists (select 1 from feedback f where f.session_id = s.id and f.rating = 1) as liked,
        exists (select 1 from chat_turns t where t.session_id = s.id and t.status <> 'ok') as "hasIssue",
        exists (select 1 from chat_turns t where t.session_id = s.id and t.status = 'ok'
                and coalesce(jsonb_array_length(t.sources), 0) = 0) as unsourced
      from chat_sessions s
      where ${where}
      order by s.last_at desc
      limit ${PAGE_SIZE} offset ${(options.page - 1) * PAGE_SIZE}
    `),
    rows<{ total: number }>(sql`select count(*)::int as total from chat_sessions s where ${where}`),
  ]);
  return { rows: list, total: count[0]?.total ?? 0 };
}

export type ChatTurnRow = {
  id: string;
  messageId: string | null;
  question: string;
  answer: string | null;
  tools: { name: string; input: unknown }[] | null;
  sources: { url: string; title?: string }[] | null;
  inputTokens: number | null;
  outputTokens: number | null;
  costUsd: number | null;
  latencyMs: number | null;
  status: string;
  createdAt: string;
  rating: number | null;
};

export async function chatDetail(id: string) {
  const [session] = await rows<
    Omit<ChatRow, 'firstQuestion' | 'disliked' | 'liked' | 'hasIssue' | 'unsourced'> & {
      visitor: string | null;
    }
  >(sql`
    select id, locale, country, device, visitor, started_at as "startedAt", last_at as "lastAt", turns, cost_usd as "costUsd"
    from chat_sessions where id = ${id}
  `);
  if (!session) return null;
  const turns = await rows<ChatTurnRow>(sql`
    select t.id, t.message_id as "messageId", t.question, t.answer, t.tools, t.sources,
      t.input_tokens as "inputTokens", t.output_tokens as "outputTokens", t.cost_usd as "costUsd",
      t.latency_ms as "latencyMs", t.status, t.created_at as "createdAt",
      (select f.rating from feedback f where f.session_id = t.session_id and f.message_id = t.message_id
       order by f.created_at desc limit 1) as rating
    from chat_turns t where t.session_id = ${id} order by t.created_at
  `);
  // Other conversations by the same visitor, newest first.
  const others = session.visitor
    ? await rows<{ id: string; lastAt: string; turns: number }>(sql`
        select id, last_at as "lastAt", turns from chat_sessions
        where visitor = ${session.visitor} and id <> ${id} order by last_at desc limit 5
      `)
    : [];
  return { session, turns, others };
}

/* ── Job-description analyses ──────────────────────────────────────────── */

export type MatchRow = {
  id: string;
  createdAt: string;
  locale: string;
  country: string | null;
  score: number | null;
  cacheHit: boolean;
  status: string;
  costUsd: number | null;
  latencyMs: number | null;
  excerpt: string;
  /** The job title, as the extraction stage read it off the posting. */
  role: string | null;
  requirementCount: number | null;
};

export async function listMatches(options: { page: number; status?: string }) {
  const where = options.status ? sql`status = ${options.status}` : sql`true`;
  const [list, count] = await Promise.all([
    rows<MatchRow>(sql`
      select id::text, created_at as "createdAt", locale, country, score, cache_hit as "cacheHit", status,
        cost_usd as "costUsd", latency_ms as "latencyMs",
        left(regexp_replace(jd, '\\s+', ' ', 'g'), 180) as excerpt,
        requirements->>'role' as role,
        jsonb_array_length(coalesce(result->'requirements', '[]'::jsonb)) as "requirementCount"
      from match_runs where ${where}
      order by created_at desc
      limit ${PAGE_SIZE} offset ${(options.page - 1) * PAGE_SIZE}
    `),
    rows<{ total: number }>(sql`select count(*)::int as total from match_runs where ${where}`),
  ]);
  return { rows: list, total: count[0]?.total ?? 0 };
}

export type MatchResult = {
  verdict?: string;
  requirements?: {
    requirement?: string;
    kind?: 'must' | 'nice';
    level?: 'strong' | 'partial' | 'none';
    note?: string;
    url?: string | null;
  }[];
  talkingPoints?: string[];
};

export async function matchDetail(id: string) {
  if (!isUuid(id)) return null;
  const [row] = await rows<
    MatchRow & { jd: string; result: MatchResult | null; visitor: string | null }
  >(sql`
    select id::text, created_at as "createdAt", locale, country, score, cache_hit as "cacheHit", status,
      cost_usd as "costUsd", latency_ms as "latencyMs", jd, result, visitor,
      requirements->>'role' as role
    from match_runs where id = ${id}::uuid
  `);
  return row ?? null;
}

/** Requirements judged "none" most often: the gaps postings keep asking about. */
export async function commonGaps(since: string, until: string, limit = 10) {
  return rows<{ requirement: string; times: number }>(sql`
    select lower(item->>'requirement') as requirement, count(*)::int as times
    from match_runs, jsonb_array_elements(coalesce(result->'requirements', '[]'::jsonb)) as item
    where item->>'level' = 'none' and ${window(sql`created_at`, since, until)}
    group by 1 order by 2 desc, 1 limit ${limit}
  `);
}

/* ── Inbox ─────────────────────────────────────────────────────────────── */

export type ContactRow = {
  id: string;
  name: string;
  email: string;
  message: string;
  country: string | null;
  delivered: boolean;
  status: 'new' | 'read' | 'replied';
  createdAt: string;
};

export async function listContacts(options: { page: number; status?: string }) {
  const where = options.status ? sql`status = ${options.status}` : sql`true`;
  const [list, count] = await Promise.all([
    rows<ContactRow>(sql`
      select id::text, name, email, message, country, delivered, status, created_at as "createdAt"
      from contact_messages where ${where}
      order by created_at desc
      limit ${PAGE_SIZE} offset ${(options.page - 1) * PAGE_SIZE}
    `),
    rows<{ total: number }>(
      sql`select count(*)::int as total from contact_messages where ${where}`,
    ),
  ]);
  return { rows: list, total: count[0]?.total ?? 0 };
}

export async function setContactStatus(id: string, status: ContactRow['status']) {
  if (!db || !isUuid(id)) return;
  await db.execute(sql`update contact_messages set status = ${status} where id = ${id}::uuid`);
}

/* ── Behaviour ─────────────────────────────────────────────────────────── */

export async function eventCounts(since: string, until: string) {
  return rows<{ name: string; total: number; visitors: number }>(sql`
    select name, count(*)::int as total, count(distinct visitor)::int as visitors
    from events where ${window(sql`created_at`, since, until)}
    group by name order by total desc
  `);
}

export async function eventBreakdown(
  name: string,
  key: string,
  since: string,
  until: string,
  limit = 8,
) {
  return rows<{ value: string | null; total: number }>(sql`
    select props->>${key} as value, count(*)::int as total
    from events where name = ${name} and ${window(sql`created_at`, since, until)}
    group by 1 order by 2 desc limit ${limit}
  `);
}

export async function recentEvents(limit = 30) {
  return rows<{
    id: string;
    name: string;
    path: string | null;
    props: Record<string, unknown> | null;
    country: string | null;
    device: string | null;
    referrer: string | null;
    createdAt: string;
  }>(sql`
    select id::text, name, path, props, country, device, referrer, created_at as "createdAt"
    from events order by created_at desc limit ${limit}
  `);
}

/* ── System ────────────────────────────────────────────────────────────── */

export async function recentErrors(limit = 20) {
  return rows<{
    id: string;
    source: string;
    message: string;
    detail: string | null;
    createdAt: string;
  }>(sql`
    select id::text, source, message, detail, created_at as "createdAt"
    from app_errors order by created_at desc limit ${limit}
  `);
}

export async function recentAudit(limit = 15) {
  return rows<{ id: string; action: string; createdAt: string }>(sql`
    select id::text, action, created_at as "createdAt" from audit_log order by created_at desc limit ${limit}
  `);
}

/* ── Insights ──────────────────────────────────────────────────────────── */

export type QuestionRow = {
  sessionId: string;
  question: string;
  answer: string | null;
  locale: string;
  createdAt: string;
};

/** Questions the agent answered without retrieving anything: the content gaps. */
export async function unsourcedQuestions(since: string, until: string, limit = 20) {
  return rows<QuestionRow>(sql`
    select t.session_id as "sessionId", t.question, left(t.answer, 280) as answer, s.locale,
      t.created_at as "createdAt"
    from chat_turns t join chat_sessions s on s.id = t.session_id
    where t.status = 'ok' and coalesce(jsonb_array_length(t.sources), 0) = 0
      and ${window(sql`t.created_at`, since, until)}
    order by t.created_at desc limit ${limit}
  `);
}

/** Answers a visitor marked 👎, with the question that drew them. */
export async function dislikedAnswers(since: string, until: string, limit = 20) {
  return rows<QuestionRow>(sql`
    select t.session_id as "sessionId", t.question, left(t.answer, 280) as answer, s.locale,
      f.created_at as "createdAt"
    from feedback f
    join chat_turns t on t.session_id = f.session_id and t.message_id = f.message_id
    join chat_sessions s on s.id = t.session_id
    where f.rating = -1 and ${window(sql`f.created_at`, since, until)}
    order by f.created_at desc limit ${limit}
  `);
}

/** What visitors ask most, by exact wording once case and spacing are ignored. */
export async function repeatedQuestions(since: string, until: string, limit = 15) {
  return rows<{ question: string; times: number }>(sql`
    select min(question) as question, count(*)::int as times
    from chat_turns
    where question <> '' and ${window(sql`created_at`, since, until)}
    group by lower(regexp_replace(trim(question), '\\s+', ' ', 'g'))
    having count(*) > 1
    order by times desc, question limit ${limit}
  `);
}

export async function feedbackSplit(since: string, until: string) {
  const [row] = await rows<{ up: number; down: number; answered: number }>(sql`
    select
      (select count(*) from feedback where rating = 1 and ${window(sql`created_at`, since, until)})::int as up,
      (select count(*) from feedback where rating = -1 and ${window(sql`created_at`, since, until)})::int as down,
      (select count(*) from chat_turns where status = 'ok' and ${window(sql`created_at`, since, until)})::int as answered
  `);
  return row ?? { up: 0, down: 0, answered: 0 };
}
