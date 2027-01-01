import { sql } from 'drizzle-orm';
import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { users } from './users';
import { workflows } from './workflows';

export const aiAgentStatusEnum = (column: string) =>
  text(column, {
    enum: ['configured', 'tested', 'deployed', 'active', 'draft', 'paused']
  } as const);

export const executionRunStatusEnum = (column: string) =>
  text(column, { enum: ['success', 'running', 'error', 'waiting'] } as const);

export const knowledgeCategoryEnum = (column: string) =>
  text(column, {
    enum: ['security', 'automations', 'apis', 'architecture', 'runbooks']
  } as const);

export const knowledgeScopeEnum = (column: string) =>
  text(column, { enum: ['global', 'repository'] } as const);

export const knowledgeDifficultyEnum = (column: string) =>
  text(column, { enum: ['Beginner', 'Intermediate', 'Advanced'] } as const);

/** Owner-scoped AI agent configuration (PR5 records). JSON columns carry the
 * web client's nested tool/knowledge/memory shapes verbatim. */
export const aiAgents = sqliteTable(
  'ai_agents',
  {
    id: text('id').primaryKey(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    workspaceId: text('workspace_id'),
    name: text('name').notNull(),
    tagline: text('tagline').notNull().default(''),
    description: text('description').notNull().default(''),
    avatar: text('avatar').notNull().default(''),
    status: aiAgentStatusEnum('status').notNull().default('draft'),
    model: text('model').notNull().default(''),
    temperature: real('temperature').notNull().default(0.7),
    systemPrompt: text('system_prompt').notNull().default(''),
    instructions: text('instructions', { mode: 'json' }).notNull().default([]),
    tools: text('tools', { mode: 'json' }).notNull().default([]),
    knowledgeSources: text('knowledge_sources', { mode: 'json' }).notNull().default([]),
    memoryConfig: text('memory_config', { mode: 'json' }).notNull().default({}),
    evaluationsCount: integer('evaluations_count').notNull().default(0),
    lastExecutedAt: text('last_executed_at'),
    lastTestedAt: text('last_tested_at'),
    lastEvaluationResult: text('last_evaluation_result', { mode: 'json' }),
    isDemo: integer('is_demo', { mode: 'boolean' }).notNull().default(false),
    createdAt: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text('updated_at').notNull().default(sql`CURRENT_TIMESTAMP`)
  },
  (table) => [
    index('ai_agents_owner_id_idx').on(table.ownerId),
    index('ai_agents_workspace_id_idx').on(table.workspaceId)
  ]
);

/** Owner-scoped DevMatrix AI conversation (PR5 records). */
export const aiConversations = sqliteTable(
  'ai_conversations',
  {
    id: text('id').primaryKey(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull().default(''),
    messages: text('messages', { mode: 'json' }).notNull().default([]),
    context: text('context', { mode: 'json' }),
    createdAt: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text('updated_at').notNull().default(sql`CURRENT_TIMESTAMP`)
  },
  (table) => [index('ai_conversations_owner_id_idx').on(table.ownerId)]
);

/**
 * Standalone execution telemetry (PR5 records). Unlike the PRD `runs`
 * table, `workflow_id` is nullable and set-null on workflow delete:
 * a run record must survive its workflow and may describe executions
 * with no persisted workflow at all.
 */
export const executionRuns = sqliteTable(
  'execution_runs',
  {
    id: text('id').primaryKey(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    workflowId: text('workflow_id').references(() => workflows.id, { onDelete: 'set null' }),
    workflowName: text('workflow_name').notNull().default(''),
    platform: text('platform').notNull().default('arvify'),
    trigger: text('trigger').notNull().default(''),
    status: executionRunStatusEnum('status').notNull().default('running'),
    durationMs: integer('duration_ms').notNull().default(0),
    startedAt: text('started_at').notNull().default(sql`CURRENT_TIMESTAMP`),
    stepsTotal: integer('steps_total'),
    stepsCompleted: integer('steps_completed'),
    stepsExecuted: integer('steps_executed'),
    outputData: text('output_data', { mode: 'json' }),
    errorMessage: text('error_message'),
    inputPayload: text('input_payload', { mode: 'json' }),
    outputPayload: text('output_payload', { mode: 'json' }),
    nodeExecutions: text('node_executions', { mode: 'json' }),
    creditCost: integer('credit_cost').notNull().default(0),
    isDemo: integer('is_demo', { mode: 'boolean' }).notNull().default(false),
    createdAt: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`)
  },
  (table) => [
    index('execution_runs_owner_created_at_idx').on(table.ownerId, table.createdAt),
    index('execution_runs_workflow_id_idx').on(table.workflowId)
  ]
);

/** Knowledge base document (PR5 records; architecture doc shape). */
export const knowledgeDocs = sqliteTable(
  'knowledge_docs',
  {
    id: text('id').primaryKey(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    workspaceId: text('workspace_id'),
    title: text('title').notNull(),
    summary: text('summary').notNull().default(''),
    markdownContent: text('markdown_content').notNull().default(''),
    category: knowledgeCategoryEnum('category').notNull().default('runbooks'),
    categoryLabel: text('category_label').notNull().default(''),
    scope: knowledgeScopeEnum('scope').notNull().default('global'),
    workspaceName: text('workspace_name'),
    tags: text('tags', { mode: 'json' }).notNull().default([]),
    difficulty: knowledgeDifficultyEnum('difficulty').notNull().default('Beginner'),
    readTime: text('read_time').notNull().default(''),
    authorId: text('author_id').notNull(),
    authorName: text('author_name').notNull().default(''),
    isPublic: integer('is_public', { mode: 'boolean' }).notNull().default(false),
    isStarter: integer('is_starter', { mode: 'boolean' }).notNull().default(false),
    isDemo: integer('is_demo', { mode: 'boolean' }).notNull().default(false),
    chunks: text('chunks', { mode: 'json' }).notNull().default([]),
    syncedRepoPath: text('synced_repo_path'),
    keyPoints: text('key_points', { mode: 'json' }),
    bestPractices: text('best_practices', { mode: 'json' }),
    codeExample: text('code_example', { mode: 'json' }),
    suggestedTool: text('suggested_tool', { mode: 'json' }),
    createdAt: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text('updated_at').notNull().default(sql`CURRENT_TIMESTAMP`)
  },
  (table) => [
    index('knowledge_docs_owner_id_idx').on(table.ownerId),
    index('knowledge_docs_workspace_id_idx').on(table.workspaceId),
    index('knowledge_docs_is_public_idx').on(table.isPublic)
  ]
);
