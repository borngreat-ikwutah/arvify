import { index, integer, pgEnum, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { users } from './users';
import { workflows } from './workflows';

export const runStatusEnum = pgEnum('run_status', ['queued', 'running', 'success', 'error']);
export const triggerTypeEnum = pgEnum('trigger_type', ['webhook', 'manual']);

/** Test run / execution record (PRD §9 Run). */
export const runs = pgTable(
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
    startedAt: timestamp('started_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
    durationMs: integer('duration_ms').notNull().default(0),
    creditCost: integer('credit_cost').notNull().default(0),
    errorCode: text('error_code'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow()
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
export const stepRuns = pgTable(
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
