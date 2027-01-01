import { randomUUID } from 'node:crypto';
import { asc, desc, eq, inArray } from 'drizzle-orm';
import { ensureDbUser, type Database } from '@arvify/db/client';
import { workflows, workflowSteps } from '@arvify/db/schema/workflows';
import type { WorkflowStepInput } from './schemas';

/**
 * D1 persistence for workflows and their ordered steps (PR3). Steps are
 * replaced wholesale on update (delete + insert in position order);
 * the DB unique index on (workflow_id, position) is the backstop, the
 * service validates uniqueness first for a clean 400.
 * `workspaceId`/`visibility` are real columns (PR4 migration 0005).
 * Create still forces `private`; public/unlisted upgrades go through
 * the publish/share endpoints, never generic CRUD.
 */

export type WorkflowStatus = (typeof workflows.$inferSelect)['status'];
export type WorkflowCategory = (typeof workflows.$inferSelect)['category'];
export type WorkflowVisibility = (typeof workflows.$inferSelect)['visibility'];

export interface WorkflowStepDto {
  id: string;
  workflowId: string;
  appId: string;
  actionId: string;
  connectionId: string | null;
  config: Record<string, unknown>;
  position: number;
}

export interface WorkflowDto {
  id: string;
  ownerId: string;
  workspaceId: string | null;
  title: string;
  name: string;
  description: string;
  category: WorkflowCategory;
  tags: string[];
  status: WorkflowStatus;
  visibility: WorkflowVisibility;
  sourceListingId: string | null;
  publishedListingId: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  steps: WorkflowStepDto[];
}

export interface CreateWorkflowInput {
  id?: string;
  workspaceId?: string | null;
  title: string;
  description?: string;
  category?: WorkflowCategory;
  tags?: string[];
  steps?: WorkflowStepInput[];
}

export interface UpdateWorkflowInput {
  workspaceId?: string | null;
  visibility?: WorkflowVisibility;
  publishedListingId?: string | null;
  title?: string;
  description?: string;
  category?: WorkflowCategory;
  tags?: string[];
  status?: WorkflowStatus;
  steps?: WorkflowStepInput[];
}

/** The web client uses `default` for "no workspace"; store that as null. */
export function normalizeWorkspaceId(value: string | null | undefined): string | null {
  const ws = typeof value === 'string' ? value.trim() : '';
  return ws && ws !== 'default' ? ws : null;
}

type WorkflowRow = typeof workflows.$inferSelect;
type StepRow = typeof workflowSteps.$inferSelect;

function toStepDto(row: StepRow): WorkflowStepDto {
  const config =
    row.config && typeof row.config === 'object' && !Array.isArray(row.config)
      ? (row.config as Record<string, unknown>)
      : {};
  return {
    id: row.id,
    workflowId: row.workflowId,
    appId: row.appId,
    actionId: row.actionId,
    connectionId: row.connectionId,
    config,
    position: row.position
  };
}

function toDto(row: WorkflowRow, steps: WorkflowStepDto[]): WorkflowDto {
  const tags = Array.isArray(row.tags) ? row.tags.filter((t): t is string => typeof t === 'string') : [];
  return {
    id: row.id,
    ownerId: row.ownerId,
    workspaceId: row.workspaceId,
    title: row.title,
    name: row.title,
    description: row.description,
    category: row.category,
    tags,
    status: row.status,
    visibility: row.visibility,
    sourceListingId: row.sourceListingId,
    publishedListingId: row.publishedListingId,
    version: row.version,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    steps
  };
}

export interface WorkflowRepository {
  listForUser(userId: string): Promise<WorkflowDto[]>;
  listForWorkspace(workspaceId: string): Promise<WorkflowDto[]>;
  listPublic(limit: number): Promise<WorkflowDto[]>;
  getById(id: string): Promise<WorkflowDto | null>;
  createForUser(
    userId: string,
    input: CreateWorkflowInput,
    profile?: { displayName?: string; email?: string }
  ): Promise<WorkflowDto>;
  update(id: string, patch: UpdateWorkflowInput): Promise<WorkflowDto | null>;
  delete(id: string): Promise<boolean>;
}

export function createWorkflowRepository(db: Database): WorkflowRepository {
  async function stepsFor(workflowIds: string[]): Promise<Map<string, WorkflowStepDto[]>> {
    const map = new Map<string, WorkflowStepDto[]>();
    if (!workflowIds.length) return map;
    const rows = await db
      .select()
      .from(workflowSteps)
      .where(inArray(workflowSteps.workflowId, workflowIds))
      .orderBy(asc(workflowSteps.position));
    for (const row of rows) {
      const dto = toStepDto(row);
      map.set(row.workflowId, [...(map.get(row.workflowId) ?? []), dto]);
    }
    return map;
  }

  async function insertSteps(workflowId: string, steps: WorkflowStepInput[]): Promise<void> {
    if (!steps.length) return;
    await db.insert(workflowSteps).values(
      steps.map((s, i) => ({
        id: s.id ?? randomUUID(),
        workflowId,
        appId: s.appId,
        actionId: s.actionId,
        connectionId: s.connectionId ?? null,
        config: s.config ?? {},
        position: s.position ?? i
      }))
    );
  }

  async function listForUser(userId: string): Promise<WorkflowDto[]> {
    const rows = await db
      .select()
      .from(workflows)
      .where(eq(workflows.ownerId, userId))
      .orderBy(desc(workflows.updatedAt));
    const steps = await stepsFor(rows.map((r) => r.id));
    return rows.map((r) => toDto(r, steps.get(r.id) ?? []));
  }

  async function listForWorkspace(workspaceId: string): Promise<WorkflowDto[]> {
    const rows = await db
      .select()
      .from(workflows)
      .where(eq(workflows.workspaceId, workspaceId))
      .orderBy(desc(workflows.updatedAt));
    const steps = await stepsFor(rows.map((r) => r.id));
    return rows.map((r) => toDto(r, steps.get(r.id) ?? []));
  }

  async function listPublic(limit: number): Promise<WorkflowDto[]> {
    const rows = await db
      .select()
      .from(workflows)
      .where(eq(workflows.visibility, 'public'))
      .orderBy(desc(workflows.updatedAt))
      .limit(limit);
    const steps = await stepsFor(rows.map((r) => r.id));
    return rows.map((r) => toDto(r, steps.get(r.id) ?? []));
  }

  async function getById(id: string): Promise<WorkflowDto | null> {
    const [row] = await db.select().from(workflows).where(eq(workflows.id, id)).limit(1);
    if (!row) return null;
    const steps = await stepsFor([id]);
    return toDto(row, steps.get(id) ?? []);
  }

  async function createForUser(
    userId: string,
    input: CreateWorkflowInput,
    profile?: { displayName?: string; email?: string }
  ): Promise<WorkflowDto> {
    await ensureDbUser(userId, profile, db);
    const now = new Date().toISOString();
    const id = input.id ?? randomUUID();
    const [inserted] = await db
      .insert(workflows)
      .values({
        id,
        ownerId: userId,
        workspaceId: normalizeWorkspaceId(input.workspaceId),
        visibility: 'private',
        title: input.title,
        description: input.description ?? '',
        category: input.category ?? 'other',
        tags: input.tags ?? [],
        status: 'draft',
        version: 1,
        createdAt: now,
        updatedAt: now
      })
      .returning();
    if (!inserted) throw new Error('Insert returned no row.');
    await insertSteps(id, input.steps ?? []);
    const created = await getById(id);
    if (!created) throw new Error('Insert returned no row.');
    return created;
  }

  async function update(id: string, patch: UpdateWorkflowInput): Promise<WorkflowDto | null> {
    const [current] = await db.select().from(workflows).where(eq(workflows.id, id)).limit(1);
    if (!current) return null;
    const set: Partial<WorkflowRow> = { updatedAt: new Date().toISOString(), version: current.version + 1 };
    if (patch.workspaceId !== undefined) set.workspaceId = normalizeWorkspaceId(patch.workspaceId);
    if (patch.visibility !== undefined) set.visibility = patch.visibility;
    if (patch.publishedListingId !== undefined) set.publishedListingId = patch.publishedListingId;
    if (patch.title !== undefined) set.title = patch.title;
    if (patch.description !== undefined) set.description = patch.description;
    if (patch.category !== undefined) set.category = patch.category;
    if (patch.tags !== undefined) set.tags = patch.tags;
    if (patch.status !== undefined) set.status = patch.status;
    const [updated] = await db.update(workflows).set(set).where(eq(workflows.id, id)).returning();
    if (!updated) return null;
    if (patch.steps !== undefined) {
      await db.delete(workflowSteps).where(eq(workflowSteps.workflowId, id));
      await insertSteps(id, patch.steps);
    }
    return getById(id);
  }

  async function deleteWorkflow(id: string): Promise<boolean> {
    await db.delete(workflowSteps).where(eq(workflowSteps.workflowId, id));
    const deleted = await db
      .delete(workflows)
      .where(eq(workflows.id, id))
      .returning({ id: workflows.id });
    return deleted.length > 0;
  }

  return { listForUser, listForWorkspace, listPublic, getById, createForUser, update, delete: deleteWorkflow };
}
