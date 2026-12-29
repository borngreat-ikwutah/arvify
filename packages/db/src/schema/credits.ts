import { sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { users } from './users';

export const creditTransactionTypeEnum = (column: string) => text(column, { enum: [
  'usage',
  'refund',
  'bonus',
  'daily_refill',
  'purchase',
  'marketplace_sale',
  'marketplace_purchase'
] } as const);

/**
 * Append-only credit ledger. Balance is ALWAYS derived as sum(amount) over a
 * user's transactions — there is no editable balance column by design.
 * `idempotencyKey` enforces exactly-once effects (daily refill per user per
 * UTC day, welcome bonus, refunds).
 */
export const creditTransactions = sqliteTable(
  'credit_transactions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    amount: integer('amount').notNull(),
    type: creditTransactionTypeEnum('type').notNull(),
    description: text('description').notNull(),
    relatedId: text('related_id'),
    idempotencyKey: text('idempotency_key').notNull(),
    createdAt: text('created_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`)
  },
  (table) => [
    uniqueIndex('credit_transactions_idempotency_key_unique').on(table.idempotencyKey),
    // Plain index only. `created_at` has one-second resolution, so a unique
    // index on (user_id, created_at) rejects legitimate same-second inserts.
    index('credit_transactions_user_created_at_idx').on(table.userId, table.createdAt)
  ]
);
