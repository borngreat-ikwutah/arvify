import { boolean, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

/**
 * Arvify user profile. `id` is the Firebase Auth UID — Firebase stays the
 * identity provider; Postgres owns product data.
 */
export const users = pgTable('users', {
  id: text('id').primaryKey(),
  username: text('username').notNull().unique(),
  displayName: text('display_name').notNull(),
  email: text('email'),
  bio: text('bio'),
  avatarUrl: text('avatar_url'),
  publishBlocked: boolean('publish_blocked').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow()
});

/** Pro plan interest capture (no checkout in MVP). */
export const waitlistEntries = pgTable(
  'waitlist_entries',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    planInterest: text('plan_interest').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow()
  },
  (table) => [uniqueIndex('waitlist_entries_email_unique').on(table.email)]
);
