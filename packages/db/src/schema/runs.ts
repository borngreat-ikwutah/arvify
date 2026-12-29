import { sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { users } from './users';
import { workflows } from './workflows';

export const runStatusEnum = (column: string) => text(column, { enum: ['queued', 'running', 'success', 'error'] } as const);
export const triggerTypeEnum = (column: string) => text(column, { enum: ['webhook', 'manual'] } as const);

/** Test run / execution record (PRD §9 Run). */
export const runs = sqliteTable(
  'runs',
  {
    id: text('id').primaryKey(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    workflowId: text('workflow_id')
      .notNull()
      .references(() => workflows.id, { onDelete: 'cascade' }),
    status: runStatusEnum('status').notNull().default('queued'),
    triggerType: triggerTypeEnum('trigger_type').notNull().default('manual'),
    startedAt: text('started_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    durationMs: integer('duration_ms').notNull().default(0),
    creditCost: integer('credit_cost').notNull().default(0),
    errorCode: text('error_code'),
    createdAt: text('created_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`)
  },
  (table) => [
    index('runs_owner_started_at_idx').on(table.ownerId, table.startedAt),
    index('runs_workflow_id_idx').on(table.workflowId)
  ]
);

/**
 * Per-step output of one run (PRD §9 StepRun). Previews are stored with
 * secrets redacted; the PRD's 30-day retention is enforced by a cleanup job.
 */
export const stepRuns = sqliteTable(
  'step_runs',
  {
    id: text('id').primaryKey(),
    runId: text('run_id')
      .notNull()
      .references(() => runs.id, { onDelete: 'cascade' }),
    stepId: text('step_id').notNull(),
    appId: text('app_id').notNull(),
    status: runStatusEnum('status').notNull().default('queued'),
    durationMs: integer('duration_ms').notNull().default(0),
    inputPreview: text('input_preview').notNull().default(''),
    outputPreview: text('output_preview').notNull().default(''),
    error: text('error')
  },
  (table) => [index('step_runs_run_id_idx').on(table.runId)]
);
