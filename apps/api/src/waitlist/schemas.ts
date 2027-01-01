import { z } from 'zod';

export const joinWaitlistSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .refine((v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Enter a valid email address.'),
  planInterest: z
    .string()
    .trim()
    .max(128, 'planInterest is too long.')
    .optional()
    .transform((v) => (v ? v : 'builder')),
  message: z.string().trim().max(1000, 'Message is too long.').optional().transform((v) => v ?? '')
});

export const adminMailSchema = z.object({
  subject: z.string().trim().min(1, 'Subject is required.').max(200, 'Subject is too long.'),
  body: z.string().trim().min(1, 'Mail body is required.').max(5000, 'Mail body is too long.')
});

export type JoinWaitlistBody = z.infer<typeof joinWaitlistSchema>;
export type AdminMailBody = z.infer<typeof adminMailSchema>;
