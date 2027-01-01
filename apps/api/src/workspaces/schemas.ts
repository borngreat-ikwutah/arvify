import { z } from 'zod';

export const workspaceVisibilitySchema = z.enum(['private', 'unlisted', 'public']);

const branchSchema = z.string().trim().max(128, 'branch is too long.');

export const createWorkspaceSchema = z.object({
  id: z.string().trim().min(1, 'id is required.').max(128, 'id is too long.').optional(),
  name: z.string().trim().min(1, 'name is required.').max(200, 'name is too long.'),
  description: z.string().max(2000, 'description is too long.').optional(),
  license: z.string().trim().max(64, 'license is too long.').optional(),
  // Accepted for client compatibility; create always forces `private`.
  visibility: workspaceVisibilitySchema.optional(),
  readme: z.string().max(32000, 'readme is too long.').optional(),
  defaultBranch: branchSchema.optional(),
  currentBranch: branchSchema.optional(),
  currentHeadCommit: z
    .string()
    .trim()
    .max(128, 'currentHeadCommit is too long.')
    .nullable()
    .optional()
    .transform((v) => (v ? v : null)),
  // Accepted for web-client compatibility; these stay in the web cache
  // until their owning modules land (PR5). Not persisted here.
  workflowIds: z.array(z.string().max(128)).max(500).optional(),
  agentIds: z.array(z.string().max(128)).max(500).optional(),
  snippetIds: z.array(z.string().max(128)).max(500).optional()
});

export const updateWorkspaceSchema = z.object({
  name: z.string().trim().min(1, 'name is required.').max(200, 'name is too long.').optional(),
  description: z.string().max(2000, 'description is too long.').optional(),
  license: z.string().trim().max(64, 'license is too long.').optional(),
  visibility: workspaceVisibilitySchema.optional(),
  readme: z.string().max(32000, 'readme is too long.').optional(),
  defaultBranch: branchSchema.optional(),
  currentBranch: branchSchema.optional(),
  currentHeadCommit: z
    .string()
    .trim()
    .max(128, 'currentHeadCommit is too long.')
    .nullable()
    .optional()
    .transform((v) => (v ? v : null)),
  workflowIds: z.array(z.string().max(128)).max(500).optional(),
  agentIds: z.array(z.string().max(128)).max(500).optional(),
  snippetIds: z.array(z.string().max(128)).max(500).optional()
});

export type CreateWorkspaceBody = z.infer<typeof createWorkspaceSchema>;
export type UpdateWorkspaceBody = z.infer<typeof updateWorkspaceSchema>;
