import { sql } from 'drizzle-orm';
import { index, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { users } from './users';
import { workspaces } from './workspaces';

export const presenceModeEnum = (column: string) =>
  text(column, { enum: ['viewing', 'editing'] } as const);

export const activityActionEnum = (column: string) =>
  text(column, {
    enum: [
      'workflow_updated',
      'workflow_cloned',
      'workflow_shared',
      'workflow_exported',
      'agent_updated',
      'commit_pushed',
      'member_joined',
      'invite_sent',
      'visibility_changed'
    ]
  } as const);

/** Ephemeral collaborator presence; live state in the per-workspace realtime DO, flushed to D1 at most once per minute (PR7). */
export const workspacePresence = sqliteTable(
  'workspace_presence',
  {
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    uid: text('uid')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    displayName: text('display_name').notNull().default(''),
    avatar: text('avatar'),
    workflowId: text('workflow_id'),
    workflowName: text('workflow_name'),
    mode: presenceModeEnum('mode').notNull().default('viewing'),
    lastActiveAt: text('last_active_at').notNull().default(sql`CURRENT_TIMESTAMP`)
  },
  (table) => [
    uniqueIndex('workspace_presence_workspace_uid_unique').on(table.workspaceId, table.uid),
    index('workspace_presence_workspace_last_active_idx').on(table.workspaceId, table.lastActiveAt)
  ]
);

/** Append-only workspace activity feed (PR5). */
export const workspaceActivity = sqliteTable(
  'workspace_activity',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    actorId: text('actor_id').notNull(),
    actorName: text('actor_name').notNull().default(''),
    actorAvatar: text('actor_avatar'),
    action: activityActionEnum('action').notNull(),
    targetName: text('target_name').notNull().default(''),
    details: text('details'),
    timestamp: text('timestamp').notNull().default(sql`CURRENT_TIMESTAMP`)
  },
  (table) => [index('workspace_activity_workspace_timestamp_idx').on(table.workspaceId, table.timestamp)]
);
