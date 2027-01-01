import { randomUUID } from 'node:crypto';
import { desc, eq, sql } from 'drizzle-orm';
import { ensureDbUser, type Database } from '@arvify/db/client';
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

function insertedWithGuard<T>(row: T | undefined): T {
  if (row === undefined) throw new Error('Insert returned no row.');
  return row;
}

async function sumBalance(executor: Database | Tx, userId: string): Promise<number> {
  const [row] = await executor
    .select({ total: sql<number>`coalesce(sum(${creditTransactions.amount}), 0)` })
    .from(creditTransactions)
    .where(eq(creditTransactions.userId, userId));
  return Number(row?.total ?? 0);
}

/*
 * D1/SQLite has no row locks and no interactive transactions. Mutations
 * stay safe through two mechanisms: the globally unique idempotency key
 * (guarded by findByIdempotencyKey plus UNIQUE-violation handling below)
 * and, for spends, the single conditional INSERT in spendCredits.
 */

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

export interface SpendCreditsInput {
  amount: number;
  description: string;
  idempotencyKey: string;
  relatedId?: string | null;
}

export interface RefundCreditsInput {
  amount: number;
  description: string;
  idempotencyKey: string;
  relatedId?: string | null;
}

export interface CreditsService {
  getBalance(userId: string): Promise<number>;
  listTransactions(userId: string, limit: number): Promise<CreditTransactionRecord[]>;
  ensureWelcomeBonus(userId: string, profile?: { displayName?: string; email?: string }): Promise<boolean>;
  ensureDailyRefill(userId: string, profile?: { displayName?: string; email?: string }): Promise<number>;
  spendCredits(userId: string, input: SpendCreditsInput, profile?: { displayName?: string; email?: string }): Promise<SpendCreditsResult>;
  refundCredits(userId: string, input: RefundCreditsInput, profile?: { displayName?: string; email?: string }): Promise<RefundCreditsResult>;
}

export function createCreditsService(db: Database): CreditsService {
  /** Derived balance: sum(amount) over the user's ledger rows (0 if none). */
  async function getBalance(userId: string): Promise<number> {
    return sumBalance(db, userId);
  }

  async function listTransactions(
    userId: string,
    limit: number,
  ): Promise<CreditTransactionRecord[]> {
    const clamped = Math.min(100, Math.max(1, Math.floor(limit) || 25));
    const rows = await db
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
  async function ensureWelcomeBonus(
    userId: string,
    profile?: { displayName?: string; email?: string },
  ): Promise<boolean> {
    await ensureDbUser(userId, profile, db);
    const tx = db;
    {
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
    }
  }

  /**
   * Top the balance up to 50 once per UTC day (`refill:<uid>:<yyyy-mm-dd>`).
   * No-op when today's refill already landed or the balance is already >= 50.
   * Returns the credited amount (0 when nothing was inserted).
   */
  async function ensureDailyRefill(
    userId: string,
    profile?: { displayName?: string; email?: string },
  ): Promise<number> {
    await ensureDbUser(userId, profile, db);
    const key = dailyRefillKey(userId, new Date());
    const tx = db;
    {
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
    }
  }


  /**
   * Spend `amount` credits (`usage`, negative amount) as one conditional
   * INSERT. The row lands only when the scoped idempotency key is unused and
   * the summed balance covers the amount, so concurrent spends cannot race
   * the check and drive the balance negative. D1 has no interactive
   * transactions or row locks to do this with.
   */
  async function spendCredits(
    userId: string,
    input: SpendCreditsInput,
    profile?: { displayName?: string; email?: string },
  ): Promise<SpendCreditsResult> {
    if (!Number.isInteger(input.amount) || input.amount <= 0) {
      throw new Error('Spend amount must be a positive integer.');
    }
    await ensureDbUser(userId, profile, db);
    const scopedKey = spendIdempotencyKey(userId, input.idempotencyKey);
    const id = randomUUID();
    try {
      await db.run(sql`
        INSERT INTO credit_transactions
          (id, user_id, amount, type, description, related_id, idempotency_key, created_at)
        SELECT
          ${id}, ${userId}, ${-input.amount}, 'usage', ${input.description},
          ${input.relatedId ?? null}, ${scopedKey}, CURRENT_TIMESTAMP
        WHERE NOT EXISTS (
          SELECT 1 FROM credit_transactions WHERE idempotency_key = ${scopedKey}
        )
        AND (
          SELECT COALESCE(SUM(amount), 0) FROM credit_transactions WHERE user_id = ${userId}
        ) >= ${input.amount}
      `);
    } catch (err) {
      // Lost an idempotency race: another request inserted this key first.
      if (!isUniqueViolation(err)) throw err;
    }
    const existing = await findByIdempotencyKey(db, scopedKey);
    if (existing) {
      return {
        ok: true as const,
        balance: await sumBalance(db, userId),
        transaction: existing,
        duplicate: existing.id !== id,
      };
    }
    return { ok: false as const, reason: 'insufficient_credits' as const, balance: await sumBalance(db, userId) };
  }


  /** Refund `amount` credits (`refund`, positive), exactly once per key. */
  async function refundCredits(
    userId: string,
    input: RefundCreditsInput,
    profile?: { displayName?: string; email?: string },
  ): Promise<RefundCreditsResult> {
    if (!Number.isInteger(input.amount) || input.amount <= 0) {
      throw new Error('Refund amount must be a positive integer.');
    }
    await ensureDbUser(userId, profile, db);
    const scopedKey = refundIdempotencyKey(userId, input.idempotencyKey);
    try {
      const tx = db;
    {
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
          transaction: toRecord(insertedWithGuard(inserted)),
          duplicate: false,
        };
    }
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

  return { getBalance, listTransactions, ensureWelcomeBonus, ensureDailyRefill, spendCredits, refundCredits };
}
