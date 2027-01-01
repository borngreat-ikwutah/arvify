import { randomUUID } from 'node:crypto';
import { desc, eq, inArray } from 'drizzle-orm';
import type { Database } from '@arvify/db/client';
import { listings } from '@arvify/db/schema/workflows';
import { users } from '@arvify/db/schema/users';
import { workspaceMembers, workspaces } from '@arvify/db/schema/workspaces';
import type { WorkflowDto, WorkflowStepDto } from '../workflows/repository';

/**
 * D1 persistence for published listings and the public-read projections
 * (PR4). Listings are point-in-time sanitized snapshots: editing a
 * draft workflow never mutates a listing until the next publish.
 * Public reads never spread raw rows — projections are built in the
 * service from these queries only.
 */

export type ListingRow = typeof listings.$inferSelect;

export interface ListingDto {
  id: string;
  ownerId: string;
  workflowId: string;
  title: string;
  description: string;
  category: string;
  tags: string[];
  sanitizedSteps: WorkflowStepDto[];
  requiredApps: string[];
  forkCount: number;
  version: number;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicMemberDto {
  id: string;
  userId: string;
  name: string;
  role: string;
}

type ListingStep = Partial<WorkflowStepDto> & { appId?: unknown; actionId?: unknown };

function toStepDto(raw: ListingStep, index: number): WorkflowStepDto {
  return {
    id: typeof raw.id === 'string' ? raw.id : '',
    workflowId: typeof raw.workflowId === 'string' ? raw.workflowId : '',
    appId: typeof raw.appId === 'string' ? raw.appId : 'app',
    actionId: typeof raw.actionId === 'string' ? raw.actionId : 'action',
    connectionId: null,
    config:
      raw.config && typeof raw.config === 'object' && !Array.isArray(raw.config)
        ? raw.config
        : {},
    position: typeof raw.position === 'number' ? raw.position : index
  };
}

function toDto(row: ListingRow): ListingDto {
  const steps = Array.isArray(row.sanitizedSteps) ? row.sanitizedSteps : [];
  return {
    id: row.id,
    ownerId: row.ownerId,
    workflowId: row.workflowId,
    title: row.title,
    description: row.description,
    category: row.category,
    tags: Array.isArray(row.tags) ? row.tags.filter((t): t is string => typeof t === 'string') : [],
    sanitizedSteps: steps.map((s, i) =>
      toStepDto(s && typeof s === 'object' ? (s as ListingStep) : {}, i)
    ),
    requiredApps: Array.isArray(row.requiredApps)
      ? row.requiredApps.filter((t): t is string => typeof t === 'string')
      : [],
    forkCount: row.forkCount,
    version: row.version,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

export interface UpsertListingInput {
  ownerId: string;
  workflow: WorkflowDto;
  sanitizedSteps: WorkflowStepDto[];
  requiredApps: string[];
}

export interface ListingRepository {
  getAnyByWorkflowId(workflowId: string): Promise<ListingDto | null>;
  getById(id: string): Promise<ListingDto | null>;
  listPublished(limit: number): Promise<ListingDto[]>;
  listPublishedByWorkflowIds(workflowIds: string[]): Promise<ListingDto[]>;
  upsertForWorkflow(input: UpsertListingInput): Promise<ListingDto>;
  setStatusByWorkflowIds(workflowIds: string[], status: 'published' | 'unpublished'): Promise<void>;
  listPublicWorkspaces(limit: number): Promise<
    Array<{
      id: string;
      ownerId: string;
      name: string;
      description: string;
      license: string;
      visibility: string;
      readme: string;
      defaultBranch: string;
      currentBranch: string;
      currentHeadCommit: string | null;
      createdAt: string;
      updatedAt: string;
    }>
  >;
  getWorkspaceById(id: string): Promise<{
    id: string;
    ownerId: string;
    name: string;
    description: string;
    license: string;
    visibility: string;
    readme: string;
    defaultBranch: string;
    currentBranch: string;
    currentHeadCommit: string | null;
    createdAt: string;
    updatedAt: string;
  } | null>;
  listMembers(workspaceId: string): Promise<PublicMemberDto[]>;
  displayNamesForUsers(userIds: string[]): Promise<Map<string, string>>;
}

export function createListingRepository(db: Database): ListingRepository {
  async function getAnyByWorkflowId(workflowId: string): Promise<ListingDto | null> {
    const [row] = await db.select().from(listings).where(eq(listings.workflowId, workflowId)).limit(1);
    return row ? toDto(row) : null;
  }

  async function getById(id: string): Promise<ListingDto | null> {
    const [row] = await db.select().from(listings).where(eq(listings.id, id)).limit(1);
    return row ? toDto(row) : null;
  }

  async function listPublished(limit: number): Promise<ListingDto[]> {
    const rows = await db
      .select()
      .from(listings)
      .where(eq(listings.status, 'published'))
      .orderBy(desc(listings.updatedAt))
      .limit(limit);
    return rows.map(toDto);
  }

  async function listPublishedByWorkflowIds(workflowIds: string[]): Promise<ListingDto[]> {
    if (!workflowIds.length) return [];
    const rows = await db
      .select()
      .from(listings)
      .where(inArray(listings.workflowId, workflowIds));
    return rows.filter((r) => r.status === 'published').map(toDto);
  }

  async function upsertForWorkflow(input: UpsertListingInput): Promise<ListingDto> {
    const now = new Date().toISOString();
    const existing = await db
      .select()
      .from(listings)
      .where(eq(listings.workflowId, input.workflow.id))
      .limit(1);
    const values = {
      ownerId: input.ownerId,
      title: input.workflow.title,
      description: input.workflow.description,
      category: input.workflow.category,
      tags: input.workflow.tags,
      sanitizedSteps: input.sanitizedSteps,
      requiredApps: input.requiredApps,
      status: 'published' as const,
      updatedAt: now
    };
    if (existing[0]) {
      const [updated] = await db
        .update(listings)
        .set({ ...values, version: existing[0].version + 1 })
        .where(eq(listings.workflowId, input.workflow.id))
        .returning();
      if (!updated) throw new Error('Listing update returned no row.');
      return toDto(updated);
    }
    const [inserted] = await db
      .insert(listings)
      .values({
        id: randomUUID(),
        workflowId: input.workflow.id,
        ...values,
        forkCount: 0,
        version: 1,
        createdAt: now
      })
      .returning();
    if (!inserted) throw new Error('Listing insert returned no row.');
    return toDto(inserted);
  }

  async function setStatusByWorkflowIds(
    workflowIds: string[],
    status: 'published' | 'unpublished'
  ): Promise<void> {
    if (!workflowIds.length) return;
    await db
      .update(listings)
      .set({ status, updatedAt: new Date().toISOString() })
      .where(inArray(listings.workflowId, workflowIds));
  }

  async function listPublicWorkspaces(limit: number) {
    return db
      .select({
        id: workspaces.id,
        ownerId: workspaces.ownerId,
        name: workspaces.name,
        description: workspaces.description,
        license: workspaces.license,
        visibility: workspaces.visibility,
        readme: workspaces.readme,
        defaultBranch: workspaces.defaultBranch,
        currentBranch: workspaces.currentBranch,
        currentHeadCommit: workspaces.currentHeadCommit,
        createdAt: workspaces.createdAt,
        updatedAt: workspaces.updatedAt
      })
      .from(workspaces)
      .where(eq(workspaces.visibility, 'public'))
      .orderBy(desc(workspaces.updatedAt))
      .limit(limit);
  }

  async function getWorkspaceById(id: string) {
    const [row] = await db
      .select({
        id: workspaces.id,
        ownerId: workspaces.ownerId,
        name: workspaces.name,
        description: workspaces.description,
        license: workspaces.license,
        visibility: workspaces.visibility,
        readme: workspaces.readme,
        defaultBranch: workspaces.defaultBranch,
        currentBranch: workspaces.currentBranch,
        currentHeadCommit: workspaces.currentHeadCommit,
        createdAt: workspaces.createdAt,
        updatedAt: workspaces.updatedAt
      })
      .from(workspaces)
      .where(eq(workspaces.id, id))
      .limit(1);
    return row ?? null;
  }

  async function listMembers(workspaceId: string): Promise<PublicMemberDto[]> {
    const rows = await db
      .select({
        uid: workspaceMembers.uid,
        role: workspaceMembers.role,
        displayName: workspaceMembers.displayName
      })
      .from(workspaceMembers)
      .where(eq(workspaceMembers.workspaceId, workspaceId));
    // Emails are deliberately not selected: they never leave the server.
    return rows.map((r) => ({ id: r.uid, userId: r.uid, name: r.displayName, role: r.role }));
  }

  async function displayNamesForUsers(userIds: string[]): Promise<Map<string, string>> {
    const map = new Map<string, string>();
    const unique = [...new Set(userIds.filter(Boolean))];
    if (!unique.length) return map;
    const rows = await db
      .select({ id: users.id, displayName: users.displayName })
      .from(users)
      .where(inArray(users.id, unique));
    for (const r of rows) map.set(r.id, r.displayName);
    return map;
  }

  return {
    getAnyByWorkflowId,
    getById,
    listPublished,
    listPublishedByWorkflowIds,
    upsertForWorkflow,
    setStatusByWorkflowIds,
    listPublicWorkspaces,
    getWorkspaceById,
    listMembers,
    displayNamesForUsers
  };
}
