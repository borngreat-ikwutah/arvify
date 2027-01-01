import type { Database } from '@arvify/db/client';
import { HttpError, validationError } from '../lib/errors';
import {
  createWorkflowRepository,
  normalizeWorkspaceId,
  type UpdateWorkflowInput,
  type WorkflowDto,
  type WorkflowRepository
} from './repository';
import type { CreateWorkflowBody, UpdateWorkflowBody, WorkflowStepInput } from './schemas';

/**
 * Workflow authorization. CRUD stays owner-scoped: the owner reads and
 * mutates; everyone else gets 403 on existing rows (public/unlisted
 * reads go through the sanitized public routes in the listings module).
 * Create forces draft status and private visibility — publishing and
 * sharing (the only ways to raise visibility) live in PR4. Steps are
 * ordered by unique position per workflow.
 */

export type { WorkflowDto };

export interface WorkflowService {
  listForUser(userId: string): Promise<WorkflowDto[]>;
  getForUser(userId: string, id: string): Promise<WorkflowDto>;
  createForUser(
    userId: string,
    input: CreateWorkflowBody,
    profile?: { displayName?: string; email?: string }
  ): Promise<WorkflowDto>;
  updateForUser(userId: string, id: string, patch: UpdateWorkflowBody): Promise<WorkflowDto>;
  deleteForUser(userId: string, id: string): Promise<boolean>;
}

function assertUniquePositions(steps: WorkflowStepInput[]): void {
  const seen = new Set<number>();
  steps.forEach((s, i) => {
    const position = s.position ?? i;
    if (seen.has(position)) {
      throw validationError([`duplicate step position ${position}.`]);
    }
    seen.add(position);
  });
}

export function createWorkflowService(db: Database): WorkflowService {
  const repo: WorkflowRepository = createWorkflowRepository(db);

  async function getOwned(userId: string, id: string): Promise<WorkflowDto> {
    const workflow = await repo.getById(id);
    if (!workflow) throw new HttpError(404, 'Workflow not found.');
    if (workflow.ownerId !== userId) {
      throw new HttpError(403, 'You do not have access to this workflow.');
    }
    return workflow;
  }

  async function listForUser(userId: string): Promise<WorkflowDto[]> {
    return repo.listForUser(userId);
  }

  async function getForUser(userId: string, id: string): Promise<WorkflowDto> {
    return getOwned(userId, id);
  }

  async function createForUser(
    userId: string,
    input: CreateWorkflowBody,
    profile?: { displayName?: string; email?: string }
  ): Promise<WorkflowDto> {
    if (input.steps) assertUniquePositions(input.steps);
    if (input.id && (await repo.getById(input.id))) {
      throw new HttpError(409, 'Workflow already exists.');
    }
    // Visibility is deliberately not passed on: create forces private.
    return repo.createForUser(
      userId,
      {
        id: input.id,
        workspaceId: normalizeWorkspaceId(input.workspaceId),
        title: input.title ?? '',
        description: input.description,
        category: input.category,
        tags: input.tags,
        steps: input.steps
      },
      profile
    );
  }

  async function updateForUser(userId: string, id: string, patch: UpdateWorkflowBody): Promise<WorkflowDto> {
    const current = await getOwned(userId, id);
    // Raising visibility is publish/share-only (scanned, maintainer-gated).
    // Downgrading to private, or re-asserting the current value, is safe here.
    if (patch.visibility && patch.visibility !== current.visibility && patch.visibility !== 'private') {
      throw new HttpError(403, 'Workflow visibility changes require publishing (owner or maintainer).');
    }
    if (patch.steps) assertUniquePositions(patch.steps);
    const dbPatch: UpdateWorkflowInput = {};
    if (patch.workspaceId !== undefined) dbPatch.workspaceId = normalizeWorkspaceId(patch.workspaceId);
    if (patch.visibility !== undefined) dbPatch.visibility = patch.visibility;
    if (patch.title !== undefined) dbPatch.title = patch.title;
    if (patch.description !== undefined) dbPatch.description = patch.description;
    if (patch.category !== undefined) dbPatch.category = patch.category;
    if (patch.tags !== undefined) dbPatch.tags = patch.tags;
    if (patch.status !== undefined) dbPatch.status = patch.status;
    if (patch.hasSteps) dbPatch.steps = patch.steps ?? [];
    const updated = await repo.update(id, dbPatch);
    if (!updated) throw new HttpError(404, 'Workflow not found.');
    return updated;
  }

  async function deleteForUser(userId: string, id: string): Promise<boolean> {
    await getOwned(userId, id);
    return repo.delete(id);
  }

  return { listForUser, getForUser, createForUser, updateForUser, deleteForUser };
}
