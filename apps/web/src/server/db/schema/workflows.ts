import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex
} from 'drizzle-orm/pg-core';
import { users } from './users';

export const workflowStatusEnum = pgEnum('workflow_status', ['draft', 'published']);
export const listingStatusEnum = pgEnum('listing_status', ['published', 'unpublished']);
export const listingCategoryEnum = pgEnum('listing_category', [
  'notifications',
  'lead_capture',
  'customer_support',
  'content',
  'email',
  'other'
]);

/** A user's editable workflow draft (PRD §9 Workflow). */
export const workflows = pgTable(
  'workflows',
  {
    id: text('id').primaryKey(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    category: listingCategoryEnum('category').notNull().default('other'),
    tags: text('tags').array().notNull().default([]),
    status: workflowStatusEnum('status').notNull().default('draft'),
    sourceListingId: text('source_listing_id'),
    publishedListingId: text('published_listing_id'),
    version: integer('version').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow()
  },
  (table) => [index('workflows_owner_id_idx').on(table.ownerId)]
);

/**
 * Ordered steps of a workflow (PRD §9 WorkflowStep). `connectionId` is null
 * in forks and exports — connections are never copied.
 */
export const workflowSteps = pgTable(
  'workflow_steps',
  {
    id: text('id').primaryKey(),
    workflowId: text('workflow_id')
      .notNull()
      .references(() => workflows.id, { onDelete: 'cascade' }),
    appId: text('app_id').notNull(),
    actionId: text('action_id').notNull(),
    connectionId: text('connection_id'),
    config: jsonb('config').notNull().default({}),
    position: integer('position').notNull()
  },
  (table) => [uniqueIndex('workflow_steps_workflow_position_unique').on(table.workflowId, table.position)]
);

/**
 * Public marketplace listing (PRD §9 Listing). `sanitizedSteps` is the
 * point-in-time secret-scanned snapshot; editing the draft never mutates it.
 */
export const listings = pgTable(
  'listings',
  {
    id: text('id').primaryKey(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    workflowId: text('workflow_id')
      .notNull()
      .references(() => workflows.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description').notNull(),
    category: listingCategoryEnum('category').notNull(),
    tags: text('tags').array().notNull().default([]),
    sanitizedSteps: jsonb('sanitized_steps').notNull().default([]),
    requiredApps: text('required_apps').array().notNull().default([]),
    forkCount: integer('fork_count').notNull().default(0),
    version: integer('version').notNull().default(1),
    status: listingStatusEnum('status').notNull().default('published'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow()
  },
  (table) => [
    index('listings_owner_id_idx').on(table.ownerId),
    index('listings_workflow_id_idx').on(table.workflowId),
    index('listings_status_created_at_idx').on(table.status, table.createdAt)
  ]
);

/** Moderation report (PRD §9 Report). */
export const reports = pgTable(
  'reports',
  {
    id: text('id').primaryKey(),
    reporterId: text('reporter_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    listingId: text('listing_id')
      .notNull()
      .references(() => listings.id, { onDelete: 'cascade' }),
    reason: text('reason').notNull(),
    status: text('status', { enum: ['open', 'resolved', 'dismissed'] })
      .notNull()
      .default('open'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow()
  },
  (table) => [index('reports_listing_id_idx').on(table.listingId)]
);
