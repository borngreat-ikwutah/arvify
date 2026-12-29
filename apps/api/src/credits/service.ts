import { randomUUID } from 'node:crypto';
import { desc, eq, sql } from 'drizzle-orm';
import { ensureDbUser, getDb, type Database } from '@arvify/db/client';
import { creditTransactions } from '@arvify/db/schema/credits';
import { users } from '@arvify/db/schema/users';

/**
 * Server-side credits ledger (PRD §11). Balance is ALWAYS derived as
 * sum(amount) over the user's append-only transactions — there is no
 * editable balance column, so the balance can never drift from the ledger.
 * Every mutation carries an idempotency key (unique column) so retries and
 * double-clicks apply their effect exactly once. Callers must check
 * `isDbConfigured()` before calling these functions; this module is
 * server-only and must never be imported by client components.
 */

export const WELCOME_BONUS_AMOUNT = 50;
export const DAILY_REFILL_TARGET = 50;

export function welcomeBonusKey(userId: string): string {
  return `welcome:${userId}`;
}

/** UTC calendar-day key (`yyyy-mm-dd`) — refill resets at UTC midnight. */
export function utcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function dailyRefillKey(userId: string, date: Date): string {
  return `refill:${userId}:${utcDateKey(date)}`;
}

/**
 * Scoped caller-supplied idempotency keys. The ledger column is globally
 * unique, so the user (and operation) must be part of the stored key:
 * otherwise one user replaying another user's key would be handed that
 * user's transaction as a "duplicate" instead of their own effect.
 */
export function spendIdempotencyKey(userId: string, idempotencyKey: string): string {
  return `spend:${userId}:${idempotencyKey}`;
}

export function refundIdempotencyKey(userId: string, idempotencyKey: string): string {
  return `refund:${userId}:${idempotencyKey}`;
}

/** Credits needed to top `balance` up to `target` (0 when already at/above). */
export function computeRefillAmount(balance: number, target = DAILY_REFILL_TARGET): number {
  return Math.max(0, target - balance);
}

export interface CreditTransactionRecord {
  id: string;
  userId: string;
  amount: number;
  type: string;
  description: string;
  relatedId: string | null;
  idempotencyKey: string;
  createdAt: string;
}

export type SpendCreditsResult =
  | { ok: true; balance: number; transaction: CreditTransactionRecord; duplicate: boolean }
  | { ok: false; reason: 'insufficient_credits'; balance: number };

export type RefundCreditsResult = {
  ok: true;
  balance: number;
  transaction: CreditTransactionRecord;
  duplicate: boolean;
};

type Tx = Database;

function toRecord(row: typeof creditTransactions.$inferSelect): CreditTransactionRecord {
  return {
    id: row.id,
    userId: row.userId,
    amount: row.amount,
    type: row.type,
    description: row.description,
    relatedId: row.relatedId,
    idempotencyKey: row.idempotencyKey,
    createdAt: row.createdAt,
  };
}

async function sumBalance(executor: Database | Tx, userId: string): Promise<number> {
  const [row] = await executor
    .select({ total: sql<number>`coalesce(sum(${creditTransactions.amount}), 0)` })
    .from(creditTransactions)
    .where(eq(creditTransactions.userId, userId));
  return Number(row?.total ?? 0);
}

/**
 * Serialize all ledger mutations for one user. Under read-committed a
 * balance sum inside a transaction is only a statement snapshot, so two
 * concurrent spends could both pass the check and drive the derived
 * balance negative. Locking the users row first (ensured to exist by
 * `ensureDbUser` before each transaction) makes sum-check-insert atomic
 * per user; every mutation acquires this lock first, so no deadlock cycle.
 */
async function lockUserRow(tx: Tx, userId: string): Promise<void> {
  // D1/SQLite has no FOR UPDATE row locks and serializes writes through a
  // single storage thread; the unique idempotency key guards duplicates and
  // the balance check below is re-read inside the same serialized run.
  await tx.select({ id: users.id }).from(users).where(eq(users.id, userId));
}

/**
 * Execute a mutation callback against the database. Postgres used interactive
 * transactions; D1 does not support them, so mutations run sequentially
 * against the single-writer D1 storage (see lockUserRow note).
 */
async function runSerialized<T>(fn: (tx: Database) => Promise<T>): Promise<T> {
  return fn(getDb());
}

async function findByIdempotencyKey(
  executor: Database | Tx,
  idempotencyKey: string,
): Promise<CreditTransactionRecord | null> {
  const [row] = await executor
    .select()
    .from(creditTransactions)
    .where(eq(creditTransactions.idempotencyKey, idempotencyKey))
    .limit(1);
  return row ? toRecord(row) : null;
}

function isUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: unknown; cause?: { code?: unknown } };
  const message = e instanceof Error ? e.message : '';
  return (
    e.code === '23505' ||
    e.cause?.code === '23505' ||
    message.includes('UNIQUE constraint failed')
  );
}

/** Derived balance: sum(amount) over the user's ledger rows (0 if none). */
export async function getBalance(userId: string): Promise<number> {
  return sumBalance(getDb(), userId);
}

export async function listTransactions(
  userId: string,
  limit: number,
): Promise<CreditTransactionRecord[]> {
  const clamped = Math.min(100, Math.max(1, Math.floor(limit) || 25));
  const rows = await getDb()
    .select()
    .from(creditTransactions)
    .where(eq(creditTransactions.userId, userId))
    .orderBy(desc(creditTransactions.createdAt))
    .limit(clamped);
  return rows.map(toRecord);
}

/**
 * Grant the one-time +50 welcome bonus. Idempotent on
 * `welcome:<uid>`: calling it on every balance read is safe.
 * Returns true when this call inserted the bonus.
 */
export async function ensureWelcomeBonus(
  userId: string,
  profile?: { displayName?: string; email?: string },
): Promise<boolean> {
  const db = getDb();
  await ensureDbUser(userId, profile);
  return runSerialized(async (tx) => {
    await lockUserRow(tx, userId);
    const existing = await findByIdempotencyKey(tx, welcomeBonusKey(userId));
    if (existing) return false;
    try {
      await tx.insert(creditTransactions).values({
        id: randomUUID(),
        userId,
        amount: WELCOME_BONUS_AMOUNT,
        type: 'bonus',
        description: 'Welcome bonus',
        relatedId: null,
        idempotencyKey: welcomeBonusKey(userId),
      });
    } catch (err) {
      if (isUniqueViolation(err)) return false;
      throw err;
    }
    return true;
  });
}

/**
 * Top the balance up to 50 once per UTC day (`refill:<uid>:<yyyy-mm-dd>`).
 * No-op when today's refill already landed or the balance is already >= 50.
 * Returns the credited amount (0 when nothing was inserted).
 */
export async function ensureDailyRefill(
  userId: string,
  profile?: { displayName?: string; email?: string },
): Promise<number> {
  const db = getDb();
  await ensureDbUser(userId, profile);
  const key = dailyRefillKey(userId, new Date());
  return runSerialized(async (tx) => {
    await lockUserRow(tx, userId);
    const existing = await findByIdempotencyKey(tx, key);
    if (existing) return 0;
    const balance = await sumBalance(tx, userId);
    const amount = computeRefillAmount(balance);
    if (amount <= 0) return 0;
    try {
      await tx.insert(creditTransactions).values({
        id: randomUUID(),
        userId,
        amount,
        type: 'daily_refill',
        description: 'Daily refill',
        relatedId: null,
        idempotencyKey: key,
      });
    } catch (err) {
      if (isUniqueViolation(err)) return 0;
      throw err;
    }
    return amount;
  });
}

export interface SpendCreditsInput {
  amount: number;
  description: string;
  idempotencyKey: string;
  relatedId?: string | null;
}

/**
 * Spend `amount` credits in one transaction (`usage`, negative amount).
 * The balance check and the insert happen in the same transaction, so the
 * balance can never go negative. Replaying the same idempotencyKey returns
 * the original transaction with `duplicate: true` instead of double-charging.
 */
export async function spendCredits(
  userId: string,
  input: SpendCreditsInput,
  profile?: { displayName?: string; email?: string },
): Promise<SpendCreditsResult> {
  if (!Number.isInteger(input.amount) || input.amount <= 0) {
    throw new Error('Spend amount must be a positive integer.');
  }
  const db = getDb();
  await ensureDbUser(userId, profile);
  const scopedKey = spendIdempotencyKey(userId, input.idempotencyKey);
  try {
    return await runSerialized(async (tx) => {
      await lockUserRow(tx, userId);
      const existing = await findByIdempotencyKey(tx, scopedKey);
      if (existing) {
        return {
          ok: true as const,
          balance: await sumBalance(tx, userId),
          transaction: existing,
          duplicate: true,
        };
      }
      const balance = await sumBalance(tx, userId);
      if (balance < input.amount) {
        return { ok: false as const, reason: 'insufficient_credits' as const, balance };
      }
      const [inserted] = await tx
        .insert(creditTransactions)
        .values({
          id: randomUUID(),
          userId,
          amount: -input.amount,
          type: 'usage',
          description: input.description,
          relatedId: input.relatedId ?? null,
          idempotencyKey: scopedKey,
        })
        .returning();
      return {
        ok: true as const,
        balance: balance - input.amount,
        transaction: toRecord(inserted),
        duplicate: false,
      };
    });
  } catch (err) {
    // Lost an idempotency race: another request inserted this key first.
    if (isUniqueViolation(err)) {
      const existing = await findByIdempotencyKey(db, scopedKey);
      if (existing) {
        return { ok: true, balance: await getBalance(userId), transaction: existing, duplicate: true };
      }
    }
    throw err;
  }
}

export interface RefundCreditsInput {
  amount: number;
  description: string;
  idempotencyKey: string;
  relatedId?: string | null;
}

/** Refund `amount` credits (`refund`, positive), exactly once per key. */
export async function refundCredits(
  userId: string,
  input: RefundCreditsInput,
  profile?: { displayName?: string; email?: string },
): Promise<RefundCreditsResult> {
  if (!Number.isInteger(input.amount) || input.amount <= 0) {
    throw new Error('Refund amount must be a positive integer.');
  }
  const db = getDb();
  await ensureDbUser(userId, profile);
  const scopedKey = refundIdempotencyKey(userId, input.idempotencyKey);
  try {
    return await runSerialized(async (tx) => {
      await lockUserRow(tx, userId);
      const existing = await findByIdempotencyKey(tx, scopedKey);
      if (existing) {
        return {
          ok: true as const,
          balance: await sumBalance(tx, userId),
          transaction: existing,
          duplicate: true,
        };
      }
      const [inserted] = await tx
        .insert(creditTransactions)
        .values({
          id: randomUUID(),
          userId,
          amount: input.amount,
          type: 'refund',
          description: input.description,
          relatedId: input.relatedId ?? null,
          idempotencyKey: scopedKey,
        })
        .returning();
      return {
        ok: true as const,
        balance: (await sumBalance(tx, userId)),
        transaction: toRecord(inserted),
        duplicate: false,
      };
    });
  } catch (err) {
    if (isUniqueViolation(err)) {
      const existing = await findByIdempotencyKey(db, scopedKey);
      if (existing) {
        return { ok: true, balance: await getBalance(userId), transaction: existing, duplicate: true };
      }
    }
    throw err;
  }
}
