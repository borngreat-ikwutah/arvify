import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

/**
 * Postgres client for server routes and jobs (Neon in free tier; any
 * Postgres via DATABASE_URL). Client components must never import this —
 * credit and connection mutations run only on the server.
 */
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is required to run server-side Postgres queries.');
}

export const db = drizzle(postgres(connectionString, { max: 10 }), { schema });
export type Database = typeof db;
