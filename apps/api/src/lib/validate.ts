import type { Context } from 'hono';
import { z } from 'zod';
import { validationError } from './errors';
import type { AppEnv } from './env';

/**
 * Parses a JSON body against a boundary schema. Throws a 400 HttpError
 * carrying the first issue message on failure. Handlers never see raw
 * parsed JSON.
 */
export async function parseBody<T>(c: Context<AppEnv>, schema: z.ZodType<T>): Promise<T> {
  const raw: unknown = await c.req.json().catch(() => ({}));
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw validationError(result.error.issues.map((issue) => issue.message));
  }
  return result.data;
}

export const paginationSchema = z.object({
  limit: z.coerce.number().int().optional().transform((v) => Math.min(100, Math.max(1, v ?? 50))),
  offset: z.coerce.number().int().optional().transform((v) => Math.max(0, v ?? 0))
});

export type Pagination = z.infer<typeof paginationSchema>;
