import { index, jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { users } from './users';

/**
 * Saved app connection (PRD §9 Connection). Secrets live only in
 * `encryptedPayload` (server-side AES-GCM ciphertext); the UI receives
 * masked previews derived from `maskedFields`.
 */
export const connections = pgTable(
  'connections',
  {
    id: text('id').primaryKey(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    appId: text('app_id').notNull(),
    name: text('name').notNull(),
    encryptedPayload: text('encrypted_payload').notNull(),
    maskedFields: jsonb('masked_fields').notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow()
  },
  (table) => [index('connections_owner_id_idx').on(table.ownerId)]
);
