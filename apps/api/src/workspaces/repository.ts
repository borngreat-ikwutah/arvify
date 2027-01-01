import { randomUUID } from 'node:crypto';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { ensureDbUser, type Database } from '@arvify/db/client';
import { workspaceMembers, workspaces } from '@arvify/db/schema/workspaces';

/**
 * D1 persistence for workspaces (PR3). Repositories assume the caller was
 * checked by the service and still encode owner/member scoping in every
 * list query. Visibility is forced `private` on create here at the
 * storage edge as well as in the service, so no caller can mint a
 * public workspace through this module (public upgrades are PR4).
 */

export type Visibility = (typeof workspaces.$inferSelect)['visibility'];
export type WorkspaceRole = (typeof workspaceMembers.$inferSelect)['role'];

export interface WorkspaceDto {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  license: string;
  visibility: Visibility;
  readme: string;
  defaultBranch: string;
  currentBranch: string;
  currentHeadCommit: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateWorkspaceInput {
  id?: string;
  name: string;
  description?: string;
  license?: string;
  readme?: string;
  defaultBranch?: string;
  currentBranch?: string;
  currentHeadCommit?: string | null;
}

export type UpdateWorkspaceInput = Partial<Omit<CreateWorkspaceInput, 'id'>> & {
  visibility?: Visibility;
};

type WorkspaceRow = typeof workspaces.$inferSelect;

function toDto(row: WorkspaceRow): WorkspaceDto {
  return {
    id: row.id,
    ownerId: row.ownerId,
    name: row.name,
    description: row.description,
    license: row.license,
    visibility: row.visibility,
    readme: row.readme,
    defaultBranch: row.defaultBranch,
    currentBranch: row.currentBranch,
    currentHeadCommit: row.currentHeadCommit,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

export interface WorkspaceRepository {
  listForUser(userId: string): Promise<WorkspaceDto[]>;
  getById(id: string): Promise<WorkspaceDto | null>;
  getMemberRole(workspaceId: string, userId: string): Promise<WorkspaceRole | null>;
  createForUser(
    userId: string,
    input: CreateWorkspaceInput,
    profile?: { displayName?: string; email?: string }
  ): Promise<WorkspaceDto>;
  update(id: string, patch: UpdateWorkspaceInput): Promise<WorkspaceDto | null>;
  delete(id: string): Promise<boolean>;
}

export function createWorkspaceRepository(db: Database): WorkspaceRepository {
  async function listForUser(userId: string): Promise<WorkspaceDto[]> {
    const owned = await db
      .select()
      .from(workspaces)
      .where(eq(workspaces.ownerId, userId))
      .orderBy(desc(workspaces.updatedAt));
    const memberRows = await db
      .select({ workspaceId: workspaceMembers.workspaceId })
      .from(workspaceMembers)
      .where(eq(workspaceMembers.uid, userId));
    const memberIds = memberRows.map((r) => r.workspaceId).filter((id) => !owned.some((w) => w.id === id));
    const memberWorkspaces = memberIds.length
      ? await db.select().from(workspaces).where(inArray(workspaces.id, memberIds))
      : [];
    return [...memberWorkspaces, ...owned].map(toDto);
  }

  async function getById(id: string): Promise<WorkspaceDto | null> {
    const [row] = await db.select().from(workspaces).where(eq(workspaces.id, id)).limit(1);
    return row ? toDto(row) : null;
  }

  async function getMemberRole(workspaceId: string, userId: string): Promise<WorkspaceRole | null> {
    const [row] = await db
      .select({ role: workspaceMembers.role })
      .from(workspaceMembers)
      .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.uid, userId)))
      .limit(1);
    return row?.role ?? null;
  }

  async function createForUser(
    userId: string,
    input: CreateWorkspaceInput,
    profile?: { displayName?: string; email?: string }
  ): Promise<WorkspaceDto> {
    await ensureDbUser(userId, profile, db);
    const now = new Date().toISOString();
    const [inserted] = await db
      .insert(workspaces)
      .values({
        id: input.id ?? randomUUID(),
        ownerId: userId,
        name: input.name,
        description: input.description ?? '',
        license: input.license ?? 'MIT',
        visibility: 'private',
        readme: input.readme ?? '',
        defaultBranch: input.defaultBranch ?? 'main',
        currentBranch: input.currentBranch ?? input.defaultBranch ?? 'main',
        currentHeadCommit: input.currentHeadCommit ?? null,
        createdAt: now,
        updatedAt: now
      })
      .returning();
    if (!inserted) throw new Error('Insert returned no row.');
    return toDto(inserted);
  }

  async function update(id: string, patch: UpdateWorkspaceInput): Promise<WorkspaceDto | null> {
    const [updated] = await db
      .update(workspaces)
      .set({ ...patch, updatedAt: new Date().toISOString() })
      .where(eq(workspaces.id, id))
      .returning();
    return updated ? toDto(updated) : null;
  }

  async function deleteWorkspace(id: string): Promise<boolean> {
    const deleted = await db
      .delete(workspaces)
      .where(eq(workspaces.id, id))
      .returning({ id: workspaces.id });
    return deleted.length > 0;
  }

  return { listForUser, getById, getMemberRole, createForUser, update, delete: deleteWorkspace };
}
