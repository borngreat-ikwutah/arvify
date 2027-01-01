import { drizzle, type DrizzleD1Database } from 'drizzle-orm/d1';
import * as schema from './schema';

/**
 * Cloudflare D1 client (SQLite). The Workers entry binds the D1 database via
 * `setDbBinding(c.env.DB)`; locally, `wrangler dev` provides the same binding.
 * Lazy: importing never throws without a binding, so callers can check
 * `isDbConfigured()` and fail closed with 503. Server-only.
 */
let cachedDb: DrizzleD1Database<typeof schema> | null = null;
let boundDatabase: D1Database | null = null;

export function setDbBinding(database: D1Database | undefined): void {
  if (database && database !== boundDatabase) {
    boundDatabase = database;
    cachedDb = null;
  }
}

export function isDbConfigured(): boolean {
  return Boolean(boundDatabase);
}

export function getDb(): DrizzleD1Database<typeof schema> {
  if (cachedDb) return cachedDb;
  if (!boundDatabase) {
    throw new Error('D1 database binding (DB) is required to run server-side queries.');
  }
  cachedDb = drizzle(boundDatabase, { schema });
  return cachedDb;
}

export type Database = DrizzleD1Database<typeof schema>;

/**
 * Ensure a `users` row exists for an owner id so FK-bound rows (credits,
 * connections) can be inserted. Idempotent via onConflictDoNothing.
 */
export function createDb(database: D1Database): DrizzleD1Database<typeof schema> {
  return drizzle(database, { schema });
}

export async function ensureDbUser(
  userId: string,
  profile?: { displayName?: string; email?: string },
  db: DrizzleD1Database<typeof schema> = getDb(),
): Promise<void> {
  await db
    .insert(schema.users)
    .values({
      id: userId,
      username: userId,
      displayName: profile?.displayName?.trim() || userId,
      email: profile?.email?.trim() || null,
    })
    .onConflictDoNothing();
}
