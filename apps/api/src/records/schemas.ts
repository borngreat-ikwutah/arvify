import { z } from 'zod';

const jsonRecord = z.record(z.string(), z.unknown());

export const aiAgentStatusSchema = z.enum([
  'configured',
  'tested',
  'deployed',
  'active',
  'draft',
  'paused'
]);

const agentFields = {
  id: z.string().trim().min(1, 'id is required.').max(128, 'id is too long.').optional(),
  workspaceId: z.string().trim().max(128).nullable().optional(),
  name: z.string().trim().min(1, 'name is required.').max(200, 'name is too long.'),
  tagline: z.string().max(200).optional(),
  description: z.string().max(2000).optional(),
  avatar: z.string().max(512).optional(),
  status: aiAgentStatusSchema.optional(),
  model: z.string().trim().max(128).optional(),
  temperature: z.number().min(0).max(2).optional(),
  systemPrompt: z.string().max(32000).optional(),
  instructions: z.array(z.string().max(4000)).max(100).optional(),
  tools: z.array(jsonRecord).max(100).optional(),
  knowledgeSources: z.array(jsonRecord).max(100).optional(),
  memoryConfig: jsonRecord.optional(),
  evaluationsCount: z.number().int().min(0).optional(),
  lastExecutedAt: z.string().trim().max(64).nullable().optional(),
  lastTestedAt: z.string().trim().max(64).nullable().optional(),
  lastEvaluationResult: jsonRecord.nullable().optional(),
  isDemo: z.boolean().optional()
};

export const createAiAgentSchema = z.object(agentFields);
export const updateAiAgentSchema = z.object(agentFields).partial();

const conversationFields = {
  id: z.string().trim().min(1, 'id is required.').max(128, 'id is too long.').optional(),
  title: z.string().trim().max(256).optional(),
  messages: z.array(jsonRecord).max(500).optional(),
  context: jsonRecord.nullable().optional(),
  createdAt: z.string().trim().max(64).optional()
};

export const createAiConversationSchema = z.object(conversationFields);
export const updateAiConversationSchema = z.object(conversationFields).partial();

export const executionRunStatusSchema = z.enum(['success', 'running', 'error', 'waiting']);

export const createExecutionRunSchema = z.object({
  id: z.string().trim().min(1, 'id is required.').max(128, 'id is too long.').optional(),
  workflowId: z.string().trim().max(128).nullable().optional(),
  workflowName: z.string().trim().max(256).optional(),
  platform: z.string().trim().max(64).optional(),
  trigger: z.string().trim().max(128).optional(),
  status: executionRunStatusSchema.optional(),
  durationMs: z.number().int().min(0).optional(),
  startedAt: z.string().trim().max(128).optional(),
  stepsTotal: z.number().int().min(0).nullable().optional(),
  stepsCompleted: z.number().int().min(0).nullable().optional(),
  stepsExecuted: z.number().int().min(0).nullable().optional(),
  outputData: z.unknown().nullable().optional(),
  errorMessage: z.string().max(2000).nullable().optional(),
  inputPayload: z.unknown().nullable().optional(),
  outputPayload: z.unknown().nullable().optional(),
  nodeExecutions: z.array(jsonRecord).max(200).optional(),
  creditCost: z.number().int().min(0).optional(),
  isDemo: z.boolean().optional()
});

export const knowledgeCategorySchema = z.enum([
  'security',
  'automations',
  'apis',
  'architecture',
  'runbooks'
]);
export const knowledgeScopeSchema = z.enum(['global', 'repository']);
export const knowledgeDifficultySchema = z.enum(['Beginner', 'Intermediate', 'Advanced']);

const knowledgeFields = {
  id: z.string().trim().min(1, 'id is required.').max(128, 'id is too long.').optional(),
  workspaceId: z.string().trim().max(128).nullable().optional(),
  workspaceName: z.string().trim().max(128).nullable().optional(),
  title: z.string().trim().max(200, 'title is too long.').optional(),
  summary: z.string().max(600).optional(),
  markdownContent: z.string().max(200000).optional(),
  category: knowledgeCategorySchema.optional(),
  categoryLabel: z.string().trim().max(128).optional(),
  scope: knowledgeScopeSchema.optional(),
  tags: z.array(z.string().trim().max(64)).max(50).optional(),
  difficulty: knowledgeDifficultySchema.optional(),
  readTime: z.string().trim().max(64).optional(),
  authorId: z.string().trim().max(128).optional(),
  authorName: z.string().trim().max(200).optional(),
  isPublic: z.boolean().optional(),
  isStarter: z.boolean().optional(),
  isDemo: z.boolean().optional(),
  chunks: z.array(jsonRecord).max(200).optional(),
  syncedRepoPath: z.string().trim().max(512).nullable().optional(),
  keyPoints: z.array(z.string().max(500)).max(50).nullable().optional(),
  bestPractices: z.array(z.string().max(500)).max(50).nullable().optional(),
  codeExample: jsonRecord.nullable().optional(),
  suggestedTool: jsonRecord.nullable().optional(),
  createdAt: z.string().trim().max(64).optional()
};

export const createKnowledgeDocSchema = z
  .object(knowledgeFields)
  .refine((v) => Boolean(v.title), 'title is required.');

export const updateKnowledgeDocSchema = z.object(knowledgeFields).partial();

export type CreateAiAgentBody = z.infer<typeof createAiAgentSchema>;
export type UpdateAiAgentBody = z.infer<typeof updateAiAgentSchema>;
export type CreateAiConversationBody = z.infer<typeof createAiConversationSchema>;
export type UpdateAiConversationBody = z.infer<typeof updateAiConversationSchema>;
export type CreateExecutionRunBody = z.infer<typeof createExecutionRunSchema>;
export type CreateKnowledgeDocBody = z.infer<typeof createKnowledgeDocSchema>;
export type UpdateKnowledgeDocBody = z.infer<typeof updateKnowledgeDocSchema>;
