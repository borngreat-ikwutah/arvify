import { sql } from 'drizzle-orm';
import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex
} from 'drizzle-orm/sqlite-core';
import { users } from './users';

export const workflowStatusEnum = (column: string) => text(column, { enum: ['draft', 'published'] } as const);
export const workflowVisibilityEnum = (column: string) => text(column, { enum: ['private', 'unlisted', 'public'] } as const);
export const listingStatusEnum = (column: string) => text(column, { enum: ['published', 'unpublished'] } as const);
export const listingCategoryEnum = (column: string) => text(column, { enum: [
  'notifications',
  'lead_capture',
  'customer_support',
  'content',
  'email',
  'other'
] } as const);

/** A user's editable workflow draft (PRD §9 Workflow). */
export const workflows = sqliteTable(
  'workflows',
  {
    id: text('id').primaryKey(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    category: listingCategoryEnum('category').notNull().default('other'),
    tags: text('tags', { mode: 'json' }).notNull().default([]),
    workspaceId: text('workspace_id'),
    visibility: workflowVisibilityEnum('visibility').notNull().default('private'),
    status: workflowStatusEnum('status').notNull().default('draft'),
    sourceListingId: text('source_listing_id'),
    publishedListingId: text('published_listing_id'),
    version: integer('version').notNull().default(1),
    createdAt: text('created_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`)
  },
  (table) => [
    index('workflows_owner_id_idx').on(table.ownerId),
    index('workflows_workspace_id_idx').on(table.workspaceId),
    index('workflows_visibility_idx').on(table.visibility)
  ]
);

/**
 * Ordered steps of a workflow (PRD §9 WorkflowStep). `connectionId` is null
 * in forks and exports — connections are never copied.
 */
export const workflowSteps = sqliteTable(
  'workflow_steps',
  {
    id: text('id').primaryKey(),
    workflowId: text('workflow_id')
      .notNull()
      .references(() => workflows.id, { onDelete: 'cascade' }),
    appId: text('app_id').notNull(),
    actionId: text('action_id').notNull(),
    connectionId: text('connection_id'),
    config: text('config', { mode: 'json' }).notNull().default({}),
    position: integer('position').notNull()
  },
  (table) => [uniqueIndex('workflow_steps_workflow_position_unique').on(table.workflowId, table.position)]
);

/**
 * Public marketplace listing (PRD §9 Listing). `sanitizedSteps` is the
 * point-in-time secret-scanned snapshot; editing the draft never mutates it.
 */
export const listings = sqliteTable(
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
    tags: text('tags', { mode: 'json' }).notNull().default([]),
    sanitizedSteps: text('sanitized_steps', { mode: 'json' }).notNull().default([]),
    requiredApps: text('required_apps', { mode: 'json' }).notNull().default([]),
    forkCount: integer('fork_count').notNull().default(0),
    version: integer('version').notNull().default(1),
    status: listingStatusEnum('status').notNull().default('published'),
    createdAt: text('created_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`)
  },
  (table) => [
    index('listings_owner_id_idx').on(table.ownerId),
    index('listings_workflow_id_idx').on(table.workflowId),
    index('listings_status_created_at_idx').on(table.status, table.createdAt)
  ]
);

/** Moderation report (PRD §9 Report). */
export const reports = sqliteTable(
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
    createdAt: text('created_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`)
  },
  (table) => [index('reports_listing_id_idx').on(table.listingId)]
);
