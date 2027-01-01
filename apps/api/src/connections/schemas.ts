import { z } from 'zod';

const payloadSchema = z
  .record(z.string(), z.unknown())
  .refine((v) => Object.keys(v).length > 0, 'payload object is required.')
  .refine((v) => Object.keys(v).length <= 20, 'payload object is required.')
  .refine((v) => JSON.stringify(v).length <= 16384, 'payload object is required.');

export const createConnectionSchema = z
  .object({
    appId: z.string().trim().min(1, 'appId is required.').max(128, 'appId is too long.'),
    name: z.string().trim().min(1, 'name is required.').max(128, 'name is too long.'),
    payload: payloadSchema.optional(),
    secrets: payloadSchema.optional()
  })
  .transform((v) => ({ appId: v.appId, name: v.name, payload: v.payload ?? v.secrets }))
  .refine((v) => v.payload !== undefined, 'payload object is required.');

export const renameConnectionSchema = z.object({
  name: z.string().trim().min(1, 'name is required.').max(128, 'name is too long.')
});

export type CreateConnectionBody = z.infer<typeof createConnectionSchema>;
