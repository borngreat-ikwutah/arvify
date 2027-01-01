import { z } from 'zod';

export const spendSchema = z.object({
  amount: z
    .number({ error: 'amount must be a positive integer.' })
    .int('amount must be a positive integer.')
    .positive('amount must be a positive integer.'),
  description: z.string().trim().min(1, 'description is required.').max(500, 'description is too long.'),
  idempotencyKey: z
    .string()
    .trim()
    .min(1, 'idempotencyKey is required.')
    .max(128, 'idempotencyKey is too long.'),
  relatedId: z
    .string()
    .trim()
    .max(128, 'relatedId is too long.')
    .nullable()
    .optional()
    .transform((v) => (v ? v : null))
});

export type SpendBody = z.infer<typeof spendSchema>;
