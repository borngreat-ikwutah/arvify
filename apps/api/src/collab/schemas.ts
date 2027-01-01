import { z } from 'zod';

export const inviteRoleSchema = z.enum(['maintainer', 'write', 'read']);
export const collabRoleSchema = z.enum(['owner', 'maintainer', 'write', 'read']);
export const presenceModeSchema = z.enum(['viewing', 'editing']);
export const activityActionSchema = z.enum([
  'workflow_updated',
  'workflow_cloned',
  'workflow_shared',
  'workflow_exported',
  'agent_updated',
  'commit_pushed',
  'member_joined',
  'invite_sent',
  'visibility_changed'
]);

const emailSchema = z
  .string()
  .trim()
  .max(255, 'email is too long.')
  .transform((v) => v.toLowerCase())
  .refine((v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'email is invalid.');

export const addMemberSchema = z.object({
  uid: z.string().trim().min(1, 'uid is required.').max(128, 'uid is too long.'),
  role: inviteRoleSchema,
  displayName: z.string().max(128, 'displayName is too long.').optional(),
  email: emailSchema.optional(),
  // Accepted for client compatibility; the server stamps the caller instead.
  addedBy: z.string().trim().max(128).optional(),
  inviteId: z.string().trim().max(128).optional()
});

export const updateMemberRoleSchema = z.object({
  role: inviteRoleSchema
});

export const createInviteSchema = z.object({
  email: emailSchema,
  role: inviteRoleSchema,
  workspaceName: z.string().trim().max(128).optional()
});

export const acceptInviteSchema = z.object({
  workspaceId: z.string().trim().min(1, 'workspaceId is required.').max(128),
  inviteId: z.string().trim().min(1, 'inviteId is required.').max(128),
  displayName: z.string().trim().max(128).optional()
});

export const upsertPresenceSchema = z.object({
  displayName: z.string().trim().max(100).optional(),
  avatar: z.string().max(512).nullable().optional().transform((v) => v ?? null),
  workflowId: z.string().trim().max(128).nullable().optional().transform((v) => v ?? null),
  workflowName: z.string().trim().max(256).nullable().optional().transform((v) => v ?? null),
  mode: presenceModeSchema.optional(),
  lastActiveAt: z.string().trim().max(64).optional()
});

export const createActivitySchema = z.object({
  actorId: z.string().trim().max(128).optional(),
  actorName: z.string().trim().max(120).optional(),
  actorAvatar: z.string().max(512).nullable().optional().transform((v) => v ?? null),
  action: activityActionSchema,
  targetName: z.string().trim().max(200).optional(),
  details: z.string().max(400).nullable().optional().transform((v) => v ?? null)
});

export type AddMemberBody = z.infer<typeof addMemberSchema>;
export type UpdateMemberRoleBody = z.infer<typeof updateMemberRoleSchema>;
export type CreateInviteBody = z.infer<typeof createInviteSchema>;
export type AcceptInviteBody = z.infer<typeof acceptInviteSchema>;
export type UpsertPresenceBody = z.infer<typeof upsertPresenceSchema>;
export type CreateActivityBody = z.infer<typeof createActivitySchema>;
