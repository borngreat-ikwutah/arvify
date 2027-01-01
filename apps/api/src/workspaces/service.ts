import type { Database } from '@arvify/db/client';
import { HttpError, validationError } from '../lib/errors';
import {
  createWorkspaceRepository,
  type UpdateWorkspaceInput,
  type WorkspaceDto,
  type WorkspaceRepository,
  type WorkspaceRole
} from './repository';
import type { CreateWorkspaceBody, UpdateWorkspaceBody } from './schemas';

/**
 * Workspace authorization (backend-architecture visibility rules):
 * owner always reads; members read by role; public/unlisted read with
 * the id; mutations need owner or write role; visibility changes need
 * maintainer or owner. Create forces private. Member rows are managed
 * by PR5 collab endpoints — this service only reads roles.
 * All routes still require a signed-in caller (requireCaller), so
 * public/unlisted reads here are signed-in reads by id.
 */

export type { WorkspaceDto, WorkspaceRole };

/** Fields a `write` member may patch (mirrors the old local persist rules). */

export interface WorkspaceService {
  listForUser(userId: string): Promise<WorkspaceDto[]>;
  getForUser(userId: string, id: string): Promise<WorkspaceDto>;
  createForUser(
    userId: string,
    input: CreateWorkspaceBody,
    profile?: { displayName?: string; email?: string }
  ): Promise<WorkspaceDto>;
  updateForUser(userId: string, id: string, patch: UpdateWorkspaceBody): Promise<WorkspaceDto>;
  deleteForUser(userId: string, id: string): Promise<boolean>;
}

export function createWorkspaceService(db: Database): WorkspaceService {
  const repo: WorkspaceRepository = createWorkspaceRepository(db);

  async function roleOf(userId: string, workspace: WorkspaceDto): Promise<WorkspaceRole | null> {
    if (workspace.ownerId === userId) return 'owner';
    return repo.getMemberRole(workspace.id, userId);
  }

  async function getOr404(id: string): Promise<WorkspaceDto> {
    const workspace = await repo.getById(id);
    if (!workspace) throw new HttpError(404, 'Workspace not found.');
    return workspace;
  }

  async function listForUser(userId: string): Promise<WorkspaceDto[]> {
    return repo.listForUser(userId);
  }

  async function getForUser(userId: string, id: string): Promise<WorkspaceDto> {
    const workspace = await getOr404(id);
    if ((await roleOf(userId, workspace)) || workspace.visibility === 'public' || workspace.visibility === 'unlisted') {
      return workspace;
    }
    throw new HttpError(403, 'You do not have access to this workspace.');
  }

  async function createForUser(
    userId: string,
    input: CreateWorkspaceBody,
    profile?: { displayName?: string; email?: string }
  ): Promise<WorkspaceDto> {
    if (input.id && (await repo.getById(input.id))) {
      throw new HttpError(409, 'Workspace already exists.');
    }
    // Visibility is deliberately not passed on: create forces private.
    return repo.createForUser(userId, input, profile);
  }

  async function updateForUser(userId: string, id: string, patch: UpdateWorkspaceBody): Promise<WorkspaceDto> {
    const workspace = await getOr404(id);
    const role = await roleOf(userId, workspace);
    if (!role || role === 'read') {
      throw new HttpError(403, 'You do not have permission to edit this workspace.');
    }
    if (patch.visibility !== undefined && role !== 'owner' && role !== 'maintainer') {
      throw new HttpError(403, 'Only the owner or a maintainer can change workspace visibility.');
    }
    const dbPatch: UpdateWorkspaceInput = {};
    if (role === 'write') {
      if (patch.readme !== undefined) dbPatch.readme = patch.readme;
      if (patch.defaultBranch !== undefined) dbPatch.defaultBranch = patch.defaultBranch;
      if (patch.currentBranch !== undefined) dbPatch.currentBranch = patch.currentBranch;
      if (patch.currentHeadCommit !== undefined) dbPatch.currentHeadCommit = patch.currentHeadCommit;
    } else {
      if (patch.name !== undefined) dbPatch.name = patch.name;
      if (patch.description !== undefined) dbPatch.description = patch.description;
      if (patch.license !== undefined) dbPatch.license = patch.license;
      if (patch.visibility !== undefined) dbPatch.visibility = patch.visibility;
      if (patch.readme !== undefined) dbPatch.readme = patch.readme;
      if (patch.defaultBranch !== undefined) dbPatch.defaultBranch = patch.defaultBranch;
      if (patch.currentBranch !== undefined) dbPatch.currentBranch = patch.currentBranch;
      if (patch.currentHeadCommit !== undefined) dbPatch.currentHeadCommit = patch.currentHeadCommit;
    }
    const updated = await repo.update(id, dbPatch);
    if (!updated) throw validationError(['Workspace not found.']);
    return updated;
  }

  async function deleteForUser(userId: string, id: string): Promise<boolean> {
    const workspace = await getOr404(id);
    if (workspace.ownerId !== userId) {
      throw new HttpError(403, 'Only the workspace owner can delete this workspace.');
    }
    return repo.delete(id);
  }

  return { listForUser, getForUser, createForUser, updateForUser, deleteForUser };
}
