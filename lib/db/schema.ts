import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  smallint,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

/**
 * Everything the admin reads. Visitors are never stored by IP: `visitor` is an
 * HMAC of the address (see lib/privacy.ts), so the same reader can be followed
 * across a conversation without the database ever holding who they are.
 *
 * Costs are doubles rather than numerics: they are estimates of fractions of a
 * cent, shown to four places, and never summed into anything that is billed.
 */

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

export const chatSessions = pgTable(
  'chat_sessions',
  {
    /** The chat id `useChat` sends with every request. */
    id: text('id').primaryKey(),
    visitor: text('visitor'),
    locale: text('locale').notNull(),
    country: text('country'),
    device: text('device'),
    referrer: text('referrer'),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    lastAt: timestamp('last_at', { withTimezone: true }).notNull().defaultNow(),
    turns: integer('turns').notNull().default(0),
    costUsd: doublePrecision('cost_usd').notNull().default(0),
  },
  (table) => [index('chat_sessions_last_at_idx').on(table.lastAt)],
);

export const chatTurns = pgTable(
  'chat_turns',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: text('session_id')
      .notNull()
      .references(() => chatSessions.id, { onDelete: 'cascade' }),
    /** The assistant message id, which is what feedback refers to. */
    messageId: text('message_id'),
    question: text('question').notNull(),
    answer: text('answer'),
    /** [{ name, input }] in call order. */
    tools: jsonb('tools'),
    /** [{ url, title }] the answer drew on. */
    sources: jsonb('sources'),
    model: text('model'),
    inputTokens: integer('input_tokens'),
    outputTokens: integer('output_tokens'),
    cachedTokens: integer('cached_tokens'),
    costUsd: doublePrecision('cost_usd'),
    latencyMs: integer('latency_ms'),
    /** ok | error | rate | budget | too_long */
    status: text('status').notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    index('chat_turns_session_idx').on(table.sessionId),
    index('chat_turns_created_idx').on(table.createdAt),
  ],
);

export const feedback = pgTable(
  'feedback',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: text('session_id').notNull(),
    messageId: text('message_id').notNull(),
    /** 1 or -1. */
    rating: smallint('rating').notNull(),
    comment: text('comment'),
    createdAt: createdAt(),
  },
  (table) => [index('feedback_message_idx').on(table.sessionId, table.messageId)],
);

export const matchRuns = pgTable(
  'match_runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    visitor: text('visitor'),
    locale: text('locale').notNull(),
    country: text('country'),
    jd: text('jd').notNull(),
    jdHash: text('jd_hash').notNull(),
    cacheHit: boolean('cache_hit').notNull().default(false),
    requirements: jsonb('requirements'),
    result: jsonb('result'),
    score: integer('score'),
    costUsd: doublePrecision('cost_usd'),
    latencyMs: integer('latency_ms'),
    /** ok | error | rate | budget | no_evidence */
    status: text('status').notNull(),
    createdAt: createdAt(),
  },
  (table) => [index('match_runs_created_idx').on(table.createdAt)],
);

export const contactMessages = pgTable(
  'contact_messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    message: text('message').notNull(),
    visitor: text('visitor'),
    country: text('country'),
    /** Whether Resend accepted it; the row is kept either way. */
    delivered: boolean('delivered').notNull().default(false),
    /** new | read | replied */
    status: text('status').notNull().default('new'),
    createdAt: createdAt(),
  },
  (table) => [index('contact_messages_created_idx').on(table.createdAt)],
);

export const events = pgTable(
  'events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** cv_download | chat_open | project_open | locale_switch | outbound … */
    name: text('name').notNull(),
    path: text('path'),
    props: jsonb('props'),
    visitor: text('visitor'),
    locale: text('locale'),
    country: text('country'),
    device: text('device'),
    referrer: text('referrer'),
    createdAt: createdAt(),
  },
  (table) => [index('events_name_created_idx').on(table.name, table.createdAt)],
);

export const appErrors = pgTable(
  'app_errors',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** chat | match | contact | track | cron | admin */
    source: text('source').notNull(),
    message: text('message').notNull(),
    detail: text('detail'),
    createdAt: createdAt(),
  },
  (table) => [index('app_errors_created_idx').on(table.createdAt)],
);

/**
 * One row per day, written by the daily cron: Vercel Web Analytics for that
 * day (Hobby keeps only a month of it) plus the day's totals from the tables
 * above. This is the dataset the admin downloads.
 */
export const dailySnapshots = pgTable('daily_snapshots', {
  day: date('day').primaryKey(),
  data: jsonb('data').notNull(),
  createdAt: createdAt(),
});

export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** login | login_failed | logout | setting_changed | data_deleted … */
    action: text('action').notNull(),
    detail: jsonb('detail'),
    visitor: text('visitor'),
    createdAt: createdAt(),
  },
  (table) => [index('audit_log_created_idx').on(table.createdAt)],
);
