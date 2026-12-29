import { index, pgEnum, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';
import { users } from './users';

export const workspaceVisibilityEnum = pgEnum('workspace_visibility', [
  'private',
  'unlisted',
  'public'
]);
export const workspaceRoleEnum = pgEnum('workspace_role', [
  'owner',
  'maintainer',
  'write',
  'read'
]);
export const inviteStatusEnum = pgEnum('invite_status', ['pending', 'accepted', 'revoked']);

/** Project repository bounding workflows, agents, and docs (current app model). */
export const workspaces = pgTable(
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
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow()
  },
  (table) => [index('workspaces_owner_id_idx').on(table.ownerId)]
);

/** Role-based collaborator membership (granted server-side via invites only). */
export const workspaceMembers = pgTable(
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
    addedAt: timestamp('added_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
    displayName: text('display_name').notNull().default(''),
    email: text('email').notNull().default('')
  },
  (table) => [
    uniqueIndex('workspace_members_workspace_uid_unique').on(table.workspaceId, table.uid),
    index('workspace_members_uid_idx').on(table.uid)
  ]
);

/** Email invitation for workspace collaboration (acceptance is server-only). */
export const workspaceInvites = pgTable(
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
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' }).notNull()
  },
  (table) => [
    uniqueIndex('workspace_invites_workspace_email_unique').on(table.workspaceId, table.email),
    index('workspace_invites_email_idx').on(table.email)
  ]
);
