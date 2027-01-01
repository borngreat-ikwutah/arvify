import { z } from 'zod';

export const workflowCategorySchema = z.enum([
  'notifications',
  'lead_capture',
  'customer_support',
  'content',
  'email',
  'other'
]);

export const workflowStatusSchema = z.enum(['draft', 'published']);

const stepObjectSchema = z.object({
  id: z.string().trim().min(1).max(128).optional(),
  appId: z.string().trim().min(1, 'step appId is required.').max(128, 'step appId is too long.'),
  actionId: z.string().trim().min(1, 'step actionId is required.').max(128, 'step actionId is too long.'),
  connectionId: z.string().trim().max(128).nullable().optional().transform((v) => v ?? null),
  config: z.record(z.string(), z.unknown()).optional().transform((v) => v ?? {}),
  position: z.number().int().min(0, 'step position must be at least 0.').optional()
});

/** Web-client node shape, mapped onto a step at the boundary. */
const nodeObjectSchema = z.object({
  id: z.string().trim().max(128).optional(),
  name: z.string().max(256).optional(),
  type: z.string().trim().max(128).optional(),
  appId: z.string().trim().max(128).optional(),
  actionId: z.string().trim().max(128).optional(),
  connectionId: z.string().trim().max(128).nullable().optional().transform((v) => v ?? null),
  config: z.record(z.string(), z.unknown()).optional(),
  parameters: z.record(z.string(), z.unknown()).optional()
});

export interface WorkflowStepInput {
  id?: string;
  appId: string;
  actionId: string;
  connectionId: string | null;
  config: Record<string, unknown>;
  position?: number;
}

function stepsFrom(
  steps: z.infer<typeof stepObjectSchema>[] | undefined,
  nodes: z.infer<typeof nodeObjectSchema>[] | undefined
): WorkflowStepInput[] | undefined {
  if (steps) {
    return steps.map((s, i) => ({ ...s, position: s.position ?? i }));
  }
  if (nodes) {
    return nodes.map((n, i) => ({
      ...(n.id ? { id: n.id } : {}),
      appId: n.appId || n.type || 'app',
      actionId: n.actionId || n.id || 'action',
      connectionId: n.connectionId ?? null,
      config: n.config ?? n.parameters ?? {},
      position: i
    }));
  }
  return undefined;
}

const stepsField = {
  steps: z.array(stepObjectSchema).max(200, 'too many steps.').optional(),
  nodes: z.array(nodeObjectSchema).max(200, 'too many steps.').optional()
};

export const createWorkflowSchema = z
  .object({
    id: z.string().trim().min(1).max(128).optional(),
    title: z.string().trim().max(256, 'title is too long.').optional(),
    name: z.string().trim().max(256, 'name is too long.').optional(),
    description: z.string().max(2000, 'description is too long.').optional(),
    category: workflowCategorySchema.optional(),
    tags: z.array(z.string().trim().max(64)).max(20).optional(),
    // Accepted for compatibility; create forces draft/private (PR4 owns publish).
    status: workflowStatusSchema.optional(),
    visibility: z.enum(['private', 'unlisted', 'public']).optional(),
    // Accepted for compatibility; the workflows table has no workspace
    // column yet, so this is not persisted (owner-scoped for now).
    workspaceId: z.string().trim().max(128).optional(),
    ...stepsField
  })
  .transform((v) => ({
    id: v.id,
    title: v.title ?? v.name,
    description: v.description,
    category: v.category,
    tags: v.tags,
    status: v.status,
    visibility: v.visibility,
    workspaceId: v.workspaceId,
    steps: stepsFrom(v.steps, v.nodes)
  }))
  .refine((v) => Boolean(v.title), 'title is required.');

export const updateWorkflowSchema = z
  .object({
    title: z.string().trim().min(1, 'title is required.').max(256, 'title is too long.').optional(),
    name: z.string().trim().min(1, 'name is required.').max(256, 'name is too long.').optional(),
    description: z.string().max(2000, 'description is too long.').optional(),
    category: workflowCategorySchema.optional(),
    tags: z.array(z.string().trim().max(64)).max(20).optional(),
    status: workflowStatusSchema.optional(),
    visibility: z.enum(['private', 'unlisted', 'public']).optional(),
    workspaceId: z.string().trim().max(128).optional(),
    ...stepsField
  })
  .transform((v) => ({
    title: v.title ?? v.name,
    description: v.description,
    category: v.category,
    tags: v.tags,
    status: v.status,
    visibility: v.visibility,
    workspaceId: v.workspaceId,
    steps: stepsFrom(v.steps, v.nodes),
    hasSteps: v.steps !== undefined || v.nodes !== undefined
  }));

export type CreateWorkflowBody = z.infer<typeof createWorkflowSchema>;
export type UpdateWorkflowBody = z.infer<typeof updateWorkflowSchema>;
