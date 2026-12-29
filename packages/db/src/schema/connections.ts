import { sql } from 'drizzle-orm';
import { index, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { users } from './users';

/**
 * Saved app connection (PRD §9 Connection). Secrets live only in
 * `encryptedPayload` (server-side AES-GCM ciphertext); the UI receives
 * masked previews derived from `maskedFields`.
 */
export const connections = sqliteTable(
  'connections',
  {
    id: text('id').primaryKey(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    appId: text('app_id').notNull(),
    name: text('name').notNull(),
    encryptedPayload: text('encrypted_payload').notNull(),
    maskedFields: text('masked_fields', { mode: 'json' }).notNull().default({}),
    createdAt: text('created_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`)
  },
  (table) => [index('connections_owner_id_idx').on(table.ownerId)]
);
