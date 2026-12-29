import { sql } from 'drizzle-orm';
import { index, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { users } from './users';

export const workspaceVisibilityEnum = (column: string) => text(column, { enum: [
  'private',
  'unlisted',
  'public'
] } as const);
export const workspaceRoleEnum = (column: string) => text(column, { enum: [
  'owner',
  'maintainer',
  'write',
  'read'
] } as const);
export const inviteStatusEnum = (column: string) => text(column, { enum: ['pending', 'accepted', 'revoked'] } as const);

/** Project repository bounding workflows, agents, and docs (current app model). */
export const workspaces = sqliteTable(
  'workspaces',
  {
    id: text('id').primaryKey(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    license: text('license').notNull().default('MIT'),
    visibility: workspaceVisibilityEnum('visibility').notNull().default('private'),
    readme: text('readme').notNull().default(''),
    defaultBranch: text('default_branch').notNull().default('main'),
    currentBranch: text('current_branch').notNull().default('main'),
    currentHeadCommit: text('current_head_commit'),
    createdAt: text('created_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`)
  },
  (table) => [index('workspaces_owner_id_idx').on(table.ownerId)]
);

/** Role-based collaborator membership (granted server-side via invites only). */
export const workspaceMembers = sqliteTable(
  'workspace_members',
  {
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    uid: text('uid')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: workspaceRoleEnum('role').notNull().default('read'),
    addedBy: text('added_by').notNull(),
    addedAt: text('added_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    displayName: text('display_name').notNull().default(''),
    email: text('email').notNull().default('')
  },
  (table) => [
    uniqueIndex('workspace_members_workspace_uid_unique').on(table.workspaceId, table.uid),
    index('workspace_members_uid_idx').on(table.uid)
  ]
);

/** Email invitation for workspace collaboration (acceptance is server-only). */
export const workspaceInvites = sqliteTable(
  'workspace_invites',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    role: workspaceRoleEnum('role').notNull().default('read'),
    invitedBy: text('invited_by').notNull(),
    status: inviteStatusEnum('status').notNull().default('pending'),
    createdAt: text('created_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    expiresAt: text('expires_at').notNull()
  },
  (table) => [
    uniqueIndex('workspace_invites_workspace_email_unique').on(table.workspaceId, table.email),
    index('workspace_invites_email_idx').on(table.email)
  ]
);
