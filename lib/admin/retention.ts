import 'server-only';
import { lt, sql } from 'drizzle-orm';
import { db, schema } from '@/lib/db';

/**
 * How long each kind of record is kept. The 90 days is a promise made to
 * visitors next to the chat and the match form, so it is not a tuning knob:
 * change the wording in messages/*.json in the same commit as this.
 *
 * Daily snapshots hold counts only, no visitor content, and are kept.
 */
export const RETENTION_DAYS = {
  visitorContent: 90,
  inbox: 365,
  audit: 365,
} as const;

const olderThan = (days: number) => sql`now() - make_interval(days => ${days})`;

export async function purgeExpired() {
  if (!db) return null;
  const v = olderThan(RETENTION_DAYS.visitorContent);

  const [sessions, feedback, matches, events, errors, contacts, audit] = await Promise.all([
    // Turns go with their session (on delete cascade).
    db
      .delete(schema.chatSessions)
      .where(lt(schema.chatSessions.lastAt, v))
      .returning({ id: schema.chatSessions.id }),
    db
      .delete(schema.feedback)
      .where(lt(schema.feedback.createdAt, v))
      .returning({ id: schema.feedback.id }),
    db
      .delete(schema.matchRuns)
      .where(lt(schema.matchRuns.createdAt, v))
      .returning({ id: schema.matchRuns.id }),
    db
      .delete(schema.events)
      .where(lt(schema.events.createdAt, v))
      .returning({ id: schema.events.id }),
    db
      .delete(schema.appErrors)
      .where(lt(schema.appErrors.createdAt, v))
      .returning({ id: schema.appErrors.id }),
    db
      .delete(schema.contactMessages)
      .where(lt(schema.contactMessages.createdAt, olderThan(RETENTION_DAYS.inbox)))
      .returning({ id: schema.contactMessages.id }),
    db
      .delete(schema.auditLog)
      .where(lt(schema.auditLog.createdAt, olderThan(RETENTION_DAYS.audit)))
      .returning({ id: schema.auditLog.id }),
  ]);

  return {
    chatSessions: sessions.length,
    feedback: feedback.length,
    matchRuns: matches.length,
    events: events.length,
    appErrors: errors.length,
    contactMessages: contacts.length,
    auditLog: audit.length,
  };
}
