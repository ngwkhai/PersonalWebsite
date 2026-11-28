import 'server-only';
import { db, schema } from '@/lib/db';

/**
 * Records what was done in the admin. Never throws: a failed audit write must
 * not turn a successful sign-in into an error, and before the first migration
 * the table does not exist yet.
 */
export async function audit(
  action: string,
  detail: Record<string, unknown> | null,
  visitor: string | null,
) {
  if (!db) return;
  try {
    await db.insert(schema.auditLog).values({ action, detail, visitor });
  } catch (error) {
    console.error('[admin] audit write failed', error);
  }
}
