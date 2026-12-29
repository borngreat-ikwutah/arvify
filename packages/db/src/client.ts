import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

/**
 * Postgres client for server routes and jobs (Neon in free tier; any
 * Postgres via DATABASE_URL). Client components must never import this —
 * credit and connection mutations run only on the server.
 *
 * Lazy-init: importing this module never throws when DATABASE_URL is unset,
 * so routes can be imported (and can return their own 503) in environments
 * without a database configured. Callers must check `isDbConfigured()`
 * before calling `getDb()`.
 */
let cachedDb: PostgresJsDatabase<typeof schema> | null = null;
let cachedConnectionString: string | null = null;

/**
 * Runtime override set by platform entries (e.g. the Cloudflare Workers
 * entry injects its Hyperdrive connection string). Takes precedence over
 * DATABASE_URL. Undefined = no override.
 */
let connectionOverride: string | undefined;

export function setDbConnectionString(connectionString: string | undefined): void {
  connectionOverride = connectionString?.trim() || undefined;
  if (connectionOverride !== cachedConnectionString) {
    cachedDb = null;
    cachedConnectionString = null;
  }
}

function resolveConnectionString(): string | undefined {
  return connectionOverride ?? process.env.DATABASE_URL?.trim() ?? undefined;
}

export function isDbConfigured(): boolean {
  return Boolean(resolveConnectionString());
}

export function getDb(): PostgresJsDatabase<typeof schema> {
  const connectionString = resolveConnectionString();
  if (!connectionString) {
    throw new Error('DATABASE_URL is required to run server-side Postgres queries.');
  }
  if (cachedDb && cachedConnectionString === connectionString) return cachedDb;
  cachedDb = drizzle(postgres(connectionString, { max: 10 }), { schema });
  cachedConnectionString = connectionString;
  return cachedDb;
}

export type Database = PostgresJsDatabase<typeof schema>;

/**
 * Ensure a `users` row exists for a Firebase UID so FK-bound rows (credits,
 * connections) can be inserted. `id` is the Firebase Auth UID (PRD data
 * model); username/display fall back to the UID until profile provisioning
 * lands. Idempotent via onConflictDoNothing.
 */
export async function ensureDbUser(
  userId: string,
  profile?: { displayName?: string; email?: string },
): Promise<void> {
  const db = getDb();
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
