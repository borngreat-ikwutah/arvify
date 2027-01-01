import { randomUUID } from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { ensureDbUser, type Database } from '@arvify/db/client';
import { aiAgents, aiConversations, executionRuns, knowledgeDocs } from '@arvify/db/schema/records';
import { workspaceMembers, workspaces } from '@arvify/db/schema/workspaces';
import { workflows } from '@arvify/db/schema/workflows';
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
 * D1 persistence for owner-scoped records (PR5): AI agents, AI
 * conversations, execution runs, knowledge docs. JSON columns carry
 * the web client's nested shapes; `Record<string, unknown>` lives
 * only at this storage edge.
 */

export type AiAgentStatus = (typeof aiAgents.$inferSelect)['status'];
export type ExecutionRunStatus = (typeof executionRuns.$inferSelect)['status'];
export type KnowledgeCategory = (typeof knowledgeDocs.$inferSelect)['category'];
export type KnowledgeScope = (typeof knowledgeDocs.$inferSelect)['scope'];
export type KnowledgeDifficulty = (typeof knowledgeDocs.$inferSelect)['difficulty'];

export interface AiAgentDto {
  id: string;
  ownerId: string;
  workspaceId: string | null;
  name: string;
  tagline: string;
  description: string;
  avatar: string;
  status: AiAgentStatus;
  model: string;
  temperature: number;
  systemPrompt: string;
  instructions: string[];
  tools: Record<string, unknown>[];
  knowledgeSources: Record<string, unknown>[];
  memoryConfig: Record<string, unknown>;
  evaluationsCount: number;
  lastExecutedAt?: string;
  lastTestedAt?: string;
  lastEvaluationResult?: Record<string, unknown>;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AiConversationDto {
  id: string;
  ownerId: string;
  title: string;
  messages: Record<string, unknown>[];
  context?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface ExecutionRunDto {
  id: string;
  ownerId: string;
  workflowId: string | null;
  workflowName: string;
  platform: string;
  trigger: string;
  status: ExecutionRunStatus;
  durationMs: number;
  startedAt: string;
  stepsTotal?: number;
  stepsCompleted?: number;
  stepsExecuted?: number;
  outputData?: unknown;
  errorMessage?: string;
  inputPayload?: unknown;
  outputPayload?: unknown;
  nodeExecutions?: Record<string, unknown>[];
  creditCost: number;
  isDemo: boolean;
}

export interface KnowledgeDocDto {
  id: string;
  ownerId: string;
  workspaceId?: string;
  title: string;
  summary: string;
  markdownContent: string;
  category: KnowledgeCategory;
  categoryLabel: string;
  scope: KnowledgeScope;
  workspaceName?: string;
  tags: string[];
  difficulty: KnowledgeDifficulty;
  readTime: string;
  authorId: string;
  authorName: string;
  isPublic: boolean;
  isStarter: boolean;
  isDemo: boolean;
  chunks: Record<string, unknown>[];
  syncedRepoPath?: string;
  keyPoints?: string[];
  bestPractices?: string[];
  codeExample?: Record<string, unknown>;
  suggestedTool?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

type AgentRow = typeof aiAgents.$inferSelect;
type ConversationRow = typeof aiConversations.$inferSelect;
type RunRow = typeof executionRuns.$inferSelect;
type KnowledgeRow = typeof knowledgeDocs.$inferSelect;

function asRecordArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter((v): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v))
    : [];
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

// Storage edge: JSON columns come back as unknown; this guard is the
// single place they become records.
function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function agentToDto(row: AgentRow): AiAgentDto {
  const dto: AiAgentDto = {
    id: row.id,
    ownerId: row.ownerId,
    workspaceId: row.workspaceId,
    name: row.name,
    tagline: row.tagline,
    description: row.description,
    avatar: row.avatar,
    status: row.status,
    model: row.model,
    temperature: row.temperature,
    systemPrompt: row.systemPrompt,
    instructions: asStringArray(row.instructions),
    tools: asRecordArray(row.tools),
    knowledgeSources: asRecordArray(row.knowledgeSources),
    memoryConfig: asRecord(row.memoryConfig),
    evaluationsCount: row.evaluationsCount,
    isDemo: row.isDemo,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
  if (row.lastExecutedAt) dto.lastExecutedAt = row.lastExecutedAt;
  if (row.lastTestedAt) dto.lastTestedAt = row.lastTestedAt;
  if (row.lastEvaluationResult) dto.lastEvaluationResult = asRecord(row.lastEvaluationResult);
  return dto;
}

function conversationToDto(row: ConversationRow): AiConversationDto {
  const dto: AiConversationDto = {
    id: row.id,
    ownerId: row.ownerId,
    title: row.title,
    messages: asRecordArray(row.messages),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
  if (row.context) dto.context = asRecord(row.context);
  return dto;
}

function runToDto(row: RunRow): ExecutionRunDto {
  const dto: ExecutionRunDto = {
    id: row.id,
    ownerId: row.ownerId,
    workflowId: row.workflowId,
    workflowName: row.workflowName,
    platform: row.platform,
    trigger: row.trigger,
    status: row.status,
    durationMs: row.durationMs,
    startedAt: row.startedAt,
    creditCost: row.creditCost,
    isDemo: row.isDemo
  };
  if (row.stepsTotal != null) dto.stepsTotal = row.stepsTotal;
  if (row.stepsCompleted != null) dto.stepsCompleted = row.stepsCompleted;
  if (row.stepsExecuted != null) dto.stepsExecuted = row.stepsExecuted;
  if (row.outputData != null) dto.outputData = row.outputData;
  if (row.errorMessage != null) dto.errorMessage = row.errorMessage;
  if (row.inputPayload != null) dto.inputPayload = row.inputPayload;
  if (row.outputPayload != null) dto.outputPayload = row.outputPayload;
  if (row.nodeExecutions != null) dto.nodeExecutions = asRecordArray(row.nodeExecutions);
  return dto;
}

function knowledgeToDto(row: KnowledgeRow): KnowledgeDocDto {
  const dto: KnowledgeDocDto = {
    id: row.id,
    ownerId: row.ownerId,
    title: row.title,
    summary: row.summary,
    markdownContent: row.markdownContent,
    category: row.category,
    categoryLabel: row.categoryLabel,
    scope: row.scope,
    tags: asStringArray(row.tags),
    difficulty: row.difficulty,
    readTime: row.readTime,
    authorId: row.authorId,
    authorName: row.authorName,
    isPublic: row.isPublic,
    isStarter: row.isStarter,
    isDemo: row.isDemo,
    chunks: asRecordArray(row.chunks),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
  if (row.workspaceId) dto.workspaceId = row.workspaceId;
  if (row.workspaceName) dto.workspaceName = row.workspaceName;
  if (row.syncedRepoPath) dto.syncedRepoPath = row.syncedRepoPath;
  if (row.keyPoints != null) dto.keyPoints = asStringArray(row.keyPoints);
  if (row.bestPractices != null) dto.bestPractices = asStringArray(row.bestPractices);
  if (row.codeExample != null) dto.codeExample = asRecord(row.codeExample);
  if (row.suggestedTool != null) dto.suggestedTool = asRecord(row.suggestedTool);
  return dto;
}

/** The web client uses `default` for "no workspace"; store that as null. */
export function normalizeWorkspaceId(value: string | null | undefined): string | null {
  const ws = typeof value === 'string' ? value.trim() : '';
  return ws && ws !== 'default' ? ws : null;
}

export interface RecordsRepository {
  // agents
  listAgents(userId: string): Promise<AiAgentDto[]>;
  getAgent(id: string): Promise<AiAgentDto | null>;
  createAgent(userId: string, input: CreateAiAgentBody, profile?: { displayName?: string; email?: string }): Promise<AiAgentDto>;
  updateAgent(id: string, patch: UpdateAiAgentBody): Promise<AiAgentDto | null>;
  deleteAgent(id: string): Promise<boolean>;
  // conversations
  listConversations(userId: string): Promise<AiConversationDto[]>;
  getConversation(id: string): Promise<AiConversationDto | null>;
  createConversation(userId: string, input: CreateAiConversationBody, profile?: { displayName?: string; email?: string }): Promise<AiConversationDto>;
  updateConversation(id: string, patch: UpdateAiConversationBody): Promise<AiConversationDto | null>;
  deleteConversation(id: string): Promise<boolean>;
  // execution runs
  listRuns(userId: string): Promise<ExecutionRunDto[]>;
  getRun(id: string): Promise<ExecutionRunDto | null>;
  upsertRun(userId: string, input: CreateExecutionRunBody, profile?: { displayName?: string; email?: string }): Promise<ExecutionRunDto>;
  workflowExists(id: string): Promise<boolean>;
  // knowledge docs
  listKnowledgeForUser(userId: string): Promise<KnowledgeDocDto[]>;
  listKnowledgeForWorkspace(workspaceId: string): Promise<KnowledgeDocDto[]>;
  getKnowledgeDoc(id: string): Promise<KnowledgeDocDto | null>;
  createKnowledgeDoc(userId: string, input: CreateKnowledgeDocBody, profile?: { displayName?: string; email?: string }): Promise<KnowledgeDocDto>;
  updateKnowledgeDoc(id: string, patch: UpdateKnowledgeDocBody): Promise<KnowledgeDocDto | null>;
  deleteKnowledgeDoc(id: string): Promise<boolean>;
  // workspace access (knowledge reads)
  getWorkspaceOwnerId(id: string): Promise<string | null>;
  getMemberRole(workspaceId: string, uid: string): Promise<string | null>;
}

export function createRecordsRepository(db: Database): RecordsRepository {
  // --- agents ---
  async function listAgents(userId: string): Promise<AiAgentDto[]> {
    const rows = await db.select().from(aiAgents).where(eq(aiAgents.ownerId, userId)).orderBy(desc(aiAgents.updatedAt));
    return rows.map(agentToDto);
  }

  async function getAgent(id: string): Promise<AiAgentDto | null> {
    const [row] = await db.select().from(aiAgents).where(eq(aiAgents.id, id)).limit(1);
    return row ? agentToDto(row) : null;
  }

  async function createAgent(
    userId: string,
    input: CreateAiAgentBody,
    profile?: { displayName?: string; email?: string }
  ): Promise<AiAgentDto> {
    await ensureDbUser(userId, profile, db);
    const now = new Date().toISOString();
    const [inserted] = await db
      .insert(aiAgents)
      .values({
        id: input.id ?? randomUUID(),
        ownerId: userId,
        workspaceId: normalizeWorkspaceId(input.workspaceId),
        name: input.name,
        tagline: input.tagline ?? '',
        description: input.description ?? '',
        avatar: input.avatar ?? '',
        status: input.status ?? 'draft',
        model: input.model ?? '',
        temperature: input.temperature ?? 0.7,
        systemPrompt: input.systemPrompt ?? '',
        instructions: input.instructions ?? [],
        tools: input.tools ?? [],
        knowledgeSources: input.knowledgeSources ?? [],
        memoryConfig: input.memoryConfig ?? {},
        evaluationsCount: input.evaluationsCount ?? 0,
        lastExecutedAt: input.lastExecutedAt ?? null,
        lastTestedAt: input.lastTestedAt ?? null,
        lastEvaluationResult: input.lastEvaluationResult ?? null,
        isDemo: input.isDemo ?? false,
        createdAt: now,
        updatedAt: now
      })
      .returning();
    if (!inserted) throw new Error('Insert returned no row.');
    return agentToDto(inserted);
  }

  async function updateAgent(id: string, patch: UpdateAiAgentBody): Promise<AiAgentDto | null> {
    const set: Partial<AgentRow> = { updatedAt: new Date().toISOString() };
    if (patch.workspaceId !== undefined) set.workspaceId = normalizeWorkspaceId(patch.workspaceId);
    if (patch.name !== undefined) set.name = patch.name;
    if (patch.tagline !== undefined) set.tagline = patch.tagline;
    if (patch.description !== undefined) set.description = patch.description;
    if (patch.avatar !== undefined) set.avatar = patch.avatar;
    if (patch.status !== undefined) set.status = patch.status;
    if (patch.model !== undefined) set.model = patch.model;
    if (patch.temperature !== undefined) set.temperature = patch.temperature;
    if (patch.systemPrompt !== undefined) set.systemPrompt = patch.systemPrompt;
    if (patch.instructions !== undefined) set.instructions = patch.instructions;
    if (patch.tools !== undefined) set.tools = patch.tools;
    if (patch.knowledgeSources !== undefined) set.knowledgeSources = patch.knowledgeSources;
    if (patch.memoryConfig !== undefined) set.memoryConfig = patch.memoryConfig;
    if (patch.evaluationsCount !== undefined) set.evaluationsCount = patch.evaluationsCount;
    if (patch.lastExecutedAt !== undefined) set.lastExecutedAt = patch.lastExecutedAt;
    if (patch.lastTestedAt !== undefined) set.lastTestedAt = patch.lastTestedAt;
    if (patch.lastEvaluationResult !== undefined) set.lastEvaluationResult = patch.lastEvaluationResult;
    if (patch.isDemo !== undefined) set.isDemo = patch.isDemo;
    const [updated] = await db.update(aiAgents).set(set).where(eq(aiAgents.id, id)).returning();
    return updated ? agentToDto(updated) : null;
  }

  async function deleteAgent(id: string): Promise<boolean> {
    const deleted = await db.delete(aiAgents).where(eq(aiAgents.id, id)).returning({ id: aiAgents.id });
    return deleted.length > 0;
  }

  // --- conversations ---
  async function listConversations(userId: string): Promise<AiConversationDto[]> {
    const rows = await db
      .select()
      .from(aiConversations)
      .where(eq(aiConversations.ownerId, userId))
      .orderBy(desc(aiConversations.updatedAt));
    return rows.map(conversationToDto);
  }

  async function getConversation(id: string): Promise<AiConversationDto | null> {
    const [row] = await db.select().from(aiConversations).where(eq(aiConversations.id, id)).limit(1);
    return row ? conversationToDto(row) : null;
  }

  async function createConversation(
    userId: string,
    input: CreateAiConversationBody,
    profile?: { displayName?: string; email?: string }
  ): Promise<AiConversationDto> {
    await ensureDbUser(userId, profile, db);
    const now = new Date().toISOString();
    const [inserted] = await db
      .insert(aiConversations)
      .values({
        id: input.id ?? randomUUID(),
        ownerId: userId,
        title: input.title ?? '',
        messages: input.messages ?? [],
        context: input.context ?? null,
        createdAt: input.createdAt ?? now,
        updatedAt: now
      })
      .returning();
    if (!inserted) throw new Error('Insert returned no row.');
    return conversationToDto(inserted);
  }

  async function updateConversation(id: string, patch: UpdateAiConversationBody): Promise<AiConversationDto | null> {
    const set: Partial<ConversationRow> = { updatedAt: new Date().toISOString() };
    if (patch.title !== undefined) set.title = patch.title;
    if (patch.messages !== undefined) set.messages = patch.messages;
    if (patch.context !== undefined) set.context = patch.context;
    const [updated] = await db.update(aiConversations).set(set).where(eq(aiConversations.id, id)).returning();
    return updated ? conversationToDto(updated) : null;
  }

  async function deleteConversation(id: string): Promise<boolean> {
    const deleted = await db.delete(aiConversations).where(eq(aiConversations.id, id)).returning({ id: aiConversations.id });
    return deleted.length > 0;
  }

  // --- execution runs ---
  async function listRuns(userId: string): Promise<ExecutionRunDto[]> {
    const rows = await db
      .select()
      .from(executionRuns)
      .where(eq(executionRuns.ownerId, userId))
      .orderBy(desc(executionRuns.createdAt));
    return rows.map(runToDto);
  }

  async function getRun(id: string): Promise<ExecutionRunDto | null> {
    const [row] = await db.select().from(executionRuns).where(eq(executionRuns.id, id)).limit(1);
    return row ? runToDto(row) : null;
  }

  async function workflowExists(id: string): Promise<boolean> {
    const [row] = await db.select({ id: workflows.id }).from(workflows).where(eq(workflows.id, id)).limit(1);
    return Boolean(row);
  }

  async function upsertRun(
    userId: string,
    input: CreateExecutionRunBody,
    profile?: { displayName?: string; email?: string }
  ): Promise<ExecutionRunDto> {
    await ensureDbUser(userId, profile, db);
    const now = new Date().toISOString();
    const values = {
      id: input.id ?? randomUUID(),
      ownerId: userId,
      workflowId: normalizeWorkspaceId(input.workflowId),
      workflowName: input.workflowName ?? '',
      platform: input.platform ?? 'arvify',
      trigger: input.trigger ?? '',
      status: input.status ?? 'running',
      durationMs: input.durationMs ?? 0,
      startedAt: input.startedAt ?? now,
      stepsTotal: input.stepsTotal ?? null,
      stepsCompleted: input.stepsCompleted ?? null,
      stepsExecuted: input.stepsExecuted ?? null,
      outputData: input.outputData ?? null,
      errorMessage: input.errorMessage ?? null,
      inputPayload: input.inputPayload ?? null,
      outputPayload: input.outputPayload ?? null,
      nodeExecutions: input.nodeExecutions ?? null,
      creditCost: input.creditCost ?? 0,
      isDemo: input.isDemo ?? false
    };
    const { id, ownerId: _ownerId, ...updateSet } = values;
    void _ownerId;
    const [row] = await db
      .insert(executionRuns)
      .values({ ...values, createdAt: now })
      .onConflictDoUpdate({ target: executionRuns.id, set: updateSet })
      .returning();
    if (!row) throw new Error('Insert returned no row.');
    return runToDto(row);
  }

  // --- knowledge docs ---
  async function listKnowledgeForUser(userId: string): Promise<KnowledgeDocDto[]> {
    const rows = await db
      .select()
      .from(knowledgeDocs)
      .where(eq(knowledgeDocs.ownerId, userId))
      .orderBy(desc(knowledgeDocs.updatedAt));
    return rows.map(knowledgeToDto);
  }

  async function listKnowledgeForWorkspace(workspaceId: string): Promise<KnowledgeDocDto[]> {
    const rows = await db
      .select()
      .from(knowledgeDocs)
      .where(eq(knowledgeDocs.workspaceId, workspaceId))
      .orderBy(desc(knowledgeDocs.updatedAt));
    return rows.map(knowledgeToDto);
  }

  async function getKnowledgeDoc(id: string): Promise<KnowledgeDocDto | null> {
    const [row] = await db.select().from(knowledgeDocs).where(eq(knowledgeDocs.id, id)).limit(1);
    return row ? knowledgeToDto(row) : null;
  }

  async function createKnowledgeDoc(
    userId: string,
    input: CreateKnowledgeDocBody,
    profile?: { displayName?: string; email?: string }
  ): Promise<KnowledgeDocDto> {
    await ensureDbUser(userId, profile, db);
    const now = new Date().toISOString();
    const [inserted] = await db
      .insert(knowledgeDocs)
      .values({
        id: input.id ?? randomUUID(),
        ownerId: userId,
        workspaceId: normalizeWorkspaceId(input.workspaceId),
        title: input.title ?? 'Untitled Runbook',
        summary: input.summary ?? '',
        markdownContent: input.markdownContent ?? '',
        category: input.category ?? 'runbooks',
        categoryLabel: input.categoryLabel ?? '',
        scope: input.scope ?? 'global',
        workspaceName: input.workspaceName ?? null,
        tags: input.tags ?? [],
        difficulty: input.difficulty ?? 'Beginner',
        readTime: input.readTime ?? '',
        authorId: input.authorId ?? userId,
        authorName: input.authorName ?? '',
        isPublic: input.isPublic ?? false,
        isStarter: input.isStarter ?? false,
        isDemo: input.isDemo ?? false,
        chunks: input.chunks ?? [],
        syncedRepoPath: input.syncedRepoPath ?? null,
        keyPoints: input.keyPoints ?? null,
        bestPractices: input.bestPractices ?? null,
        codeExample: input.codeExample ?? null,
        suggestedTool: input.suggestedTool ?? null,
        createdAt: input.createdAt ?? now,
        updatedAt: now
      })
      .returning();
    if (!inserted) throw new Error('Insert returned no row.');
    return knowledgeToDto(inserted);
  }

  async function updateKnowledgeDoc(id: string, patch: UpdateKnowledgeDocBody): Promise<KnowledgeDocDto | null> {
    const set: Partial<KnowledgeRow> = { updatedAt: new Date().toISOString() };
    if (patch.workspaceId !== undefined) set.workspaceId = normalizeWorkspaceId(patch.workspaceId);
    if (patch.workspaceName !== undefined) set.workspaceName = patch.workspaceName;
    if (patch.title !== undefined) set.title = patch.title;
    if (patch.summary !== undefined) set.summary = patch.summary;
    if (patch.markdownContent !== undefined) set.markdownContent = patch.markdownContent;
    if (patch.category !== undefined) set.category = patch.category;
    if (patch.categoryLabel !== undefined) set.categoryLabel = patch.categoryLabel;
    if (patch.scope !== undefined) set.scope = patch.scope;
    if (patch.tags !== undefined) set.tags = patch.tags;
    if (patch.difficulty !== undefined) set.difficulty = patch.difficulty;
    if (patch.readTime !== undefined) set.readTime = patch.readTime;
    if (patch.authorId !== undefined) set.authorId = patch.authorId;
    if (patch.authorName !== undefined) set.authorName = patch.authorName;
    if (patch.isPublic !== undefined) set.isPublic = patch.isPublic;
    if (patch.isStarter !== undefined) set.isStarter = patch.isStarter;
    if (patch.isDemo !== undefined) set.isDemo = patch.isDemo;
    if (patch.chunks !== undefined) set.chunks = patch.chunks;
    if (patch.syncedRepoPath !== undefined) set.syncedRepoPath = patch.syncedRepoPath;
    if (patch.keyPoints !== undefined) set.keyPoints = patch.keyPoints;
    if (patch.bestPractices !== undefined) set.bestPractices = patch.bestPractices;
    if (patch.codeExample !== undefined) set.codeExample = patch.codeExample;
    if (patch.suggestedTool !== undefined) set.suggestedTool = patch.suggestedTool;
    const [updated] = await db.update(knowledgeDocs).set(set).where(eq(knowledgeDocs.id, id)).returning();
    return updated ? knowledgeToDto(updated) : null;
  }

  async function deleteKnowledgeDoc(id: string): Promise<boolean> {
    const deleted = await db.delete(knowledgeDocs).where(eq(knowledgeDocs.id, id)).returning({ id: knowledgeDocs.id });
    return deleted.length > 0;
  }

  async function getWorkspaceOwnerId(id: string): Promise<string | null> {
    const [row] = await db.select({ ownerId: workspaces.ownerId }).from(workspaces).where(eq(workspaces.id, id)).limit(1);
    return row?.ownerId ?? null;
  }

  async function getMemberRole(workspaceId: string, uid: string): Promise<string | null> {
    const [row] = await db
      .select({ role: workspaceMembers.role })
      .from(workspaceMembers)
      .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.uid, uid)))
      .limit(1);
    return row?.role ?? null;
  }

  return {
    listAgents,
    getAgent,
    createAgent,
    updateAgent,
    deleteAgent,
    listConversations,
    getConversation,
    createConversation,
    updateConversation,
    deleteConversation,
    listRuns,
    getRun,
    upsertRun,
    workflowExists,
    listKnowledgeForUser,
    listKnowledgeForWorkspace,
    getKnowledgeDoc,
    createKnowledgeDoc,
    updateKnowledgeDoc,
    deleteKnowledgeDoc,
    getWorkspaceOwnerId,
    getMemberRole
  };
}
