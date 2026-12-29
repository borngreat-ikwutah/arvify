import { sql } from 'drizzle-orm';
import { integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

/**
 * Arvify user profile. `id` is the Firebase Auth UID — Firebase stays the
 * identity provider; Postgres owns product data.
 */
export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  username: text('username').notNull().unique(),
  displayName: text('display_name').notNull(),
  email: text('email'),
  bio: text('bio'),
  avatarUrl: text('avatar_url'),
  publishBlocked: integer('publish_blocked', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`)
});

/** Pro plan interest capture (no checkout in MVP). */
export const waitlistEntries = sqliteTable(
  'waitlist_entries',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    email: text('email').notNull(),
    planInterest: text('plan_interest').notNull(),
    message: text('message').notNull().default(''),
    mailedAt: text('mailed_at'),
    createdAt: text('created_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`)
  },
  (table) => [uniqueIndex('waitlist_entries_email_unique').on(table.email)]
);
