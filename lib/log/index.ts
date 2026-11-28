import 'server-only';
import { and, eq, sql } from 'drizzle-orm';
import { db, schema } from '@/lib/db';
import { clientKey } from '@/lib/rate-limit';
import { deviceFrom, hashVisitor } from '@/lib/privacy';

/**
 * Activity logging for the admin.
 *
 * Every writer here is called from `after()`, once the visitor already has
 * their response, and swallows its own failures: a log that cannot be written
 * is lost, never turned into an error for the person using the site. Without
 * DATABASE_URL every writer is a no-op.
 */

export type RequestContext = {
  visitor: string | null;
  country: string | null;
  device: string | null;
};

export function requestContext(headers: Headers): RequestContext {
  return {
    visitor: hashVisitor(clientKey(headers)),
    // Set by Vercel's edge; absent locally.
    country: headers.get('x-vercel-ip-country')?.slice(0, 2) || null,
    device: deviceFrom(headers.get('user-agent')),
  };
}

async function safely(label: string, write: () => Promise<unknown>) {
  if (!db) return;
  try {
    await write();
  } catch (error) {
    console.error(`[log] ${label} failed`, error);
  }
}

const clip = (value: string | null | undefined, max: number) =>
  value == null ? null : value.length > max ? `${value.slice(0, max)}…` : value;

export type ChatTurnLog = {
  sessionId: string;
  messageId: string | null;
  locale: string;
  context: RequestContext;
  question: string;
  /**
   * A request the client sends on its own after a client-side tool (the
   * agent navigating the page) — the same answer, continued. It is merged into
   * the turn it continues rather than counted as a new question.
   */
  continuation: boolean;
  answer?: string | null;
  tools?: { name: string; input: unknown }[];
  sources?: { url: string; title?: string }[];
  model?: string;
  inputTokens?: number;
  outputTokens?: number;
  cachedTokens?: number;
  costUsd?: number;
  latencyMs?: number;
  status: 'ok' | 'error' | 'rate' | 'budget' | 'too_long';
};

export function logChatTurn(entry: ChatTurnLog) {
  return safely('chat turn', async () => {
    const database = db!;
    const cost = entry.costUsd ?? 0;

    await database
      .insert(schema.chatSessions)
      .values({
        id: entry.sessionId,
        visitor: entry.context.visitor,
        locale: entry.locale,
        country: entry.context.country,
        device: entry.context.device,
        turns: entry.continuation ? 0 : 1,
        costUsd: cost,
      })
      .onConflictDoUpdate({
        target: schema.chatSessions.id,
        set: {
          lastAt: sql`now()`,
          turns: entry.continuation
            ? schema.chatSessions.turns
            : sql`${schema.chatSessions.turns} + 1`,
          costUsd: sql`${schema.chatSessions.costUsd} + ${cost}`,
        },
      });

    const details = {
      answer: clip(entry.answer, 20_000),
      model: entry.model,
      inputTokens: entry.inputTokens,
      outputTokens: entry.outputTokens,
      cachedTokens: entry.cachedTokens,
      latencyMs: entry.latencyMs,
      status: entry.status,
    };

    if (entry.continuation && entry.messageId) {
      // Extend the turn this continues: its answer grows, its tools and
      // sources accumulate, and the cost is the sum of both requests.
      const updated = await database
        .update(schema.chatTurns)
        .set({
          ...details,
          answer: sql`concat_ws(E'\n\n', nullif(${schema.chatTurns.answer}, ''), ${details.answer})`,
          tools: sql`coalesce(${schema.chatTurns.tools}, '[]'::jsonb) || ${JSON.stringify(entry.tools ?? [])}::jsonb`,
          sources: sql`coalesce(${schema.chatTurns.sources}, '[]'::jsonb) || ${JSON.stringify(entry.sources ?? [])}::jsonb`,
          inputTokens: sql`coalesce(${schema.chatTurns.inputTokens}, 0) + ${entry.inputTokens ?? 0}`,
          outputTokens: sql`coalesce(${schema.chatTurns.outputTokens}, 0) + ${entry.outputTokens ?? 0}`,
          cachedTokens: sql`coalesce(${schema.chatTurns.cachedTokens}, 0) + ${entry.cachedTokens ?? 0}`,
          costUsd: sql`coalesce(${schema.chatTurns.costUsd}, 0) + ${cost}`,
          latencyMs: sql`coalesce(${schema.chatTurns.latencyMs}, 0) + ${entry.latencyMs ?? 0}`,
        })
        .where(
          and(
            eq(schema.chatTurns.sessionId, entry.sessionId),
            eq(schema.chatTurns.messageId, entry.messageId),
          ),
        )
        .returning({ id: schema.chatTurns.id });
      if (updated.length > 0) return;
    }

    await database.insert(schema.chatTurns).values({
      sessionId: entry.sessionId,
      messageId: entry.messageId,
      question: clip(entry.question, 4_000) ?? '',
      tools: entry.tools ?? null,
      sources: entry.sources ?? null,
      costUsd: entry.costUsd ?? null,
      ...details,
    });
  });
}

export type MatchRunLog = {
  locale: string;
  context: RequestContext;
  jd: string;
  jdHash: string;
  cacheHit: boolean;
  requirements?: unknown;
  result?: unknown;
  score?: number | null;
  costUsd?: number;
  latencyMs?: number;
  status: 'ok' | 'error' | 'rate' | 'budget' | 'no_evidence';
};

export function logMatchRun(entry: MatchRunLog) {
  return safely('match run', () =>
    db!.insert(schema.matchRuns).values({
      visitor: entry.context.visitor,
      locale: entry.locale,
      country: entry.context.country,
      jd: clip(entry.jd, 12_000)!,
      jdHash: entry.jdHash,
      cacheHit: entry.cacheHit,
      requirements: entry.requirements ?? null,
      result: entry.result ?? null,
      score: entry.score ?? null,
      costUsd: entry.costUsd ?? null,
      latencyMs: entry.latencyMs ?? null,
      status: entry.status,
    }),
  );
}

export function logContact(entry: {
  name: string;
  email: string;
  message: string;
  context: RequestContext;
  delivered: boolean;
}) {
  return safely('contact', () =>
    db!.insert(schema.contactMessages).values({
      name: entry.name,
      email: entry.email,
      message: entry.message,
      visitor: entry.context.visitor,
      country: entry.context.country,
      delivered: entry.delivered,
    }),
  );
}

export function logEvent(entry: {
  name: string;
  path?: string | null;
  props?: Record<string, unknown> | null;
  locale?: string | null;
  referrer?: string | null;
  context: RequestContext;
}) {
  return safely('event', () =>
    db!.insert(schema.events).values({
      name: entry.name,
      path: clip(entry.path, 300),
      props: entry.props ?? null,
      locale: entry.locale ?? null,
      referrer: clip(entry.referrer, 200),
      visitor: entry.context.visitor,
      country: entry.context.country,
      device: entry.context.device,
    }),
  );
}

export function logFeedback(entry: { sessionId: string; messageId: string; rating: 1 | -1 }) {
  return safely('feedback', async () => {
    // One vote per answer: changing your mind replaces the earlier vote.
    await db!
      .delete(schema.feedback)
      .where(
        and(
          eq(schema.feedback.sessionId, entry.sessionId),
          eq(schema.feedback.messageId, entry.messageId),
        ),
      );
    await db!.insert(schema.feedback).values(entry);
  });
}

export function logError(source: string, error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  const detail = error instanceof Error ? (error.stack ?? null) : null;
  return safely('error', () =>
    db!.insert(schema.appErrors).values({
      source,
      message: clip(message, 1_000)!,
      detail: clip(detail, 4_000),
    }),
  );
}
