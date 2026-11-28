import 'server-only';
import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from './schema';

/**
 * The database is for the admin, never for serving a visitor. Without
 * DATABASE_URL the site runs exactly as before: `db` is null, logging is a
 * no-op, and only the admin pages say anything is missing.
 *
 * neon-http sends each query as one HTTPS request, which suits serverless
 * functions: no connection pool to exhaust and nothing to keep warm.
 */
const url = process.env.DATABASE_URL;

export const db = url ? drizzle({ client: neon(url), schema }) : null;

export { schema };
