import { z } from 'zod';

export const publishVisibilitySchema = z.enum(['public', 'unlisted']);
export const shareVisibilitySchema = z.enum(['private', 'unlisted', 'public']);

export const publishSchema = z.object({
  workspaceId: z.string().trim().min(1, 'workspaceId is required.').max(128, 'workspaceId is too long.'),
  visibility: publishVisibilitySchema.optional().transform((v) => v ?? 'public'),
  // Accepted for old-route compatibility. Workflows have no branch
  // commits on D1 yet, so the branch does not change what is scanned.
  branch: z.string().trim().max(128, 'branch is too long.').optional()
});

export const unpublishSchema = z.object({
  workspaceId: z.string().trim().min(1, 'workspaceId is required.').max(128, 'workspaceId is too long.')
});

export const shareWorkflowSchema = z.object({
  visibility: shareVisibilitySchema.optional().transform((v) => v ?? 'private'),
  autoRedact: z.boolean().optional().transform((v) => v ?? false)
});

export type PublishBody = z.infer<typeof publishSchema>;
export type UnpublishBody = z.infer<typeof unpublishSchema>;
export type ShareWorkflowBody = z.infer<typeof shareWorkflowSchema>;
