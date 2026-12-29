import { integer, pgEnum, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';
import { users } from './users';

export const creditTransactionTypeEnum = pgEnum('credit_transaction_type', [
  'usage',
  'refund',
  'bonus',
  'daily_refill',
  'purchase',
  'marketplace_sale',
  'marketplace_purchase'
]);

/**
 * Append-only credit ledger. Balance is ALWAYS derived as sum(amount) over a
 * user's transactions — there is no editable balance column by design.
 * `idempotencyKey` enforces exactly-once effects (daily refill per user per
 * UTC day, welcome bonus, refunds).
 */
export const creditTransactions = pgTable(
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
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow()
  },
  (table) => [
    uniqueIndex('credit_transactions_idempotency_key_unique').on(table.idempotencyKey),
    uniqueIndex('credit_transactions_user_created_at_idx').on(table.userId, table.createdAt)
  ]
);
