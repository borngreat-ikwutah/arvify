import type { Database } from '@arvify/db/client';
import { HttpError, validationError } from '../lib/errors';
import {
  createRecordsRepository,
  normalizeWorkspaceId,
  type AiAgentDto,
  type AiConversationDto,
  type ExecutionRunDto,
  type KnowledgeDocDto,
  type RecordsRepository
} from './repository';
import type {
  CreateAiAgentBody,
  CreateAiConversationBody,
  CreateExecutionRunBody,
  CreateKnowledgeDocBody,
  UpdateAiAgentBody,
  UpdateAiConversationBody,
  UpdateKnowledgeDocBody
} from './schemas';

/**
 * Records authorization (PR5): agents, conversations, runs, and
 * knowledge-doc mutations are owner-scoped. Knowledge reads widen per
 * the architecture visibility rule: owner always; workspace members
 * read workspace docs; public docs read by any signed-in caller.
 * All routes still require a signed-in caller.
 */

export type { AiAgentDto, AiConversationDto, ExecutionRunDto, KnowledgeDocDto };

export interface RecordsCaller {
  uid: string;
  name?: string;
  email?: string;
}

export interface RecordsService {
  listAgents(caller: RecordsCaller): Promise<AiAgentDto[]>;
  getAgent(caller: RecordsCaller, id: string): Promise<AiAgentDto>;
  createAgent(caller: RecordsCaller, input: CreateAiAgentBody): Promise<AiAgentDto>;
  updateAgent(caller: RecordsCaller, id: string, patch: UpdateAiAgentBody): Promise<AiAgentDto>;
  deleteAgent(caller: RecordsCaller, id: string): Promise<boolean>;
  listConversations(caller: RecordsCaller): Promise<AiConversationDto[]>;
  getConversation(caller: RecordsCaller, id: string): Promise<AiConversationDto>;
  createConversation(caller: RecordsCaller, input: CreateAiConversationBody): Promise<AiConversationDto>;
  updateConversation(caller: RecordsCaller, id: string, patch: UpdateAiConversationBody): Promise<AiConversationDto>;
  deleteConversation(caller: RecordsCaller, id: string): Promise<boolean>;
  createRun(caller: RecordsCaller, input: CreateExecutionRunBody): Promise<ExecutionRunDto>;
  listRuns(caller: RecordsCaller): Promise<ExecutionRunDto[]>;
  listKnowledgeForUser(caller: RecordsCaller): Promise<KnowledgeDocDto[]>;
  listKnowledgeForWorkspace(caller: RecordsCaller, workspaceId: string): Promise<KnowledgeDocDto[]>;
  getKnowledgeDoc(caller: RecordsCaller, id: string): Promise<KnowledgeDocDto>;
  createKnowledgeDoc(caller: RecordsCaller, input: CreateKnowledgeDocBody): Promise<KnowledgeDocDto>;
  updateKnowledgeDoc(caller: RecordsCaller, id: string, patch: UpdateKnowledgeDocBody): Promise<KnowledgeDocDto>;
  deleteKnowledgeDoc(caller: RecordsCaller, id: string): Promise<boolean>;
}

export function createRecordsService(db: Database): RecordsService {
  const repo: RecordsRepository = createRecordsRepository(db);

  function profileOf(caller: RecordsCaller): { displayName?: string; email?: string } {
    return { displayName: caller.name, email: caller.email };
  }

  async function getOwnedAgent(caller: RecordsCaller, id: string): Promise<AiAgentDto> {
    const agent = await repo.getAgent(id);
    if (!agent) throw new HttpError(404, 'AI agent not found.');
    if (agent.ownerId !== caller.uid) throw new HttpError(403, 'You do not have access to this AI agent.');
    return agent;
  }

  async function getOwnedConversation(caller: RecordsCaller, id: string): Promise<AiConversationDto> {
    const conv = await repo.getConversation(id);
    if (!conv) throw new HttpError(404, 'Conversation not found.');
    if (conv.ownerId !== caller.uid) throw new HttpError(403, 'You do not have access to this conversation.');
    return conv;
  }

  async function getOwnedKnowledgeDoc(caller: RecordsCaller, id: string): Promise<KnowledgeDocDto> {
    const doc = await repo.getKnowledgeDoc(id);
    if (!doc) throw new HttpError(404, 'Knowledge document not found.');
    if (doc.ownerId !== caller.uid) throw new HttpError(403, 'You do not have access to this knowledge document.');
    return doc;
  }

  async function canReadWorkspace(caller: RecordsCaller, workspaceId: string | undefined): Promise<boolean> {
    if (!workspaceId) return false;
    if ((await repo.getWorkspaceOwnerId(workspaceId)) === caller.uid) return true;
    return Boolean(await repo.getMemberRole(workspaceId, caller.uid));
  }

  return {
    async listAgents(caller) {
      return repo.listAgents(caller.uid);
    },
    async getAgent(caller, id) {
      return getOwnedAgent(caller, id);
    },
    async createAgent(caller, input) {
      if (input.id && (await repo.getAgent(input.id))) {
        throw new HttpError(409, 'AI agent already exists.');
      }
      return repo.createAgent(caller.uid, input, profileOf(caller));
    },
    async updateAgent(caller, id, patch) {
      await getOwnedAgent(caller, id);
      const updated = await repo.updateAgent(id, patch);
      if (!updated) throw new HttpError(404, 'AI agent not found.');
      return updated;
    },
    async deleteAgent(caller, id) {
      await getOwnedAgent(caller, id);
      return repo.deleteAgent(id);
    },

    async listConversations(caller) {
      return repo.listConversations(caller.uid);
    },
    async getConversation(caller, id) {
      return getOwnedConversation(caller, id);
    },
    async createConversation(caller, input) {
      if (input.id && (await repo.getConversation(input.id))) {
        throw new HttpError(409, 'Conversation already exists.');
      }
      return repo.createConversation(caller.uid, input, profileOf(caller));
    },
    async updateConversation(caller, id, patch) {
      await getOwnedConversation(caller, id);
      const updated = await repo.updateConversation(id, patch);
      if (!updated) throw new HttpError(404, 'Conversation not found.');
      return updated;
    },
    async deleteConversation(caller, id) {
      await getOwnedConversation(caller, id);
      return repo.deleteConversation(id);
    },

    async createRun(caller, input) {
      const workflowId = normalizeWorkspaceId(input.workflowId);
      if (workflowId && !(await repo.workflowExists(workflowId))) {
        throw validationError([`workflowId ${workflowId} does not reference an existing workflow.`]);
      }
      if (input.id) {
        const existing = await repo.getRun(input.id);
        if (existing && existing.ownerId !== caller.uid) {
          throw new HttpError(409, 'Execution run already exists.');
        }
      }
      // Upsert-for-owner: re-persisting the same run id updates the
      // caller's own telemetry row instead of failing (the web client
      // persists a run once per completion, then may re-save edits).
      return repo.upsertRun(caller.uid, { ...input, workflowId }, profileOf(caller));
    },
    async listRuns(caller) {
      return repo.listRuns(caller.uid);
    },

    async listKnowledgeForUser(caller) {
      return repo.listKnowledgeForUser(caller.uid);
    },
    async listKnowledgeForWorkspace(caller, workspaceId) {
      const ownerId = await repo.getWorkspaceOwnerId(workspaceId);
      if (!ownerId) throw new HttpError(404, 'Workspace not found.');
      const docs = await repo.listKnowledgeForWorkspace(workspaceId);
      if (ownerId === caller.uid || (await repo.getMemberRole(workspaceId, caller.uid))) {
        return docs;
      }
      return docs.filter((d) => d.isPublic);
    },
    async getKnowledgeDoc(caller, id) {
      const doc = await repo.getKnowledgeDoc(id);
      if (!doc) throw new HttpError(404, 'Knowledge document not found.');
      if (doc.ownerId === caller.uid || doc.isPublic || (await canReadWorkspace(caller, doc.workspaceId))) {
        return doc;
      }
      throw new HttpError(403, 'You do not have access to this knowledge document.');
    },
    async createKnowledgeDoc(caller, input) {
      const safeId = input.id?.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
      if (safeId && (await repo.getKnowledgeDoc(safeId))) {
        throw new HttpError(409, 'Knowledge document already exists.');
      }
      return repo.createKnowledgeDoc(caller.uid, { ...input, id: safeId }, profileOf(caller));
    },
    async updateKnowledgeDoc(caller, id, patch) {
      await getOwnedKnowledgeDoc(caller, id);
      const updated = await repo.updateKnowledgeDoc(id, patch);
      if (!updated) throw new HttpError(404, 'Knowledge document not found.');
      return updated;
    },
    async deleteKnowledgeDoc(caller, id) {
      await getOwnedKnowledgeDoc(caller, id);
      return repo.deleteKnowledgeDoc(id);
    }
  };
}
