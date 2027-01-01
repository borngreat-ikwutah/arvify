import { Hono } from 'hono';
import { requireAdmin, requireDb, dbOf } from '../auth/middleware';
import { HttpError } from '../lib/errors';
import type { AppEnv } from '../lib/env';
import { paginationSchema, parseBody } from '../lib/validate';
import { createWaitlistRepository } from './repository';
import { sendWaitlistMail, type MailConfig } from './mail';
import { adminMailSchema, joinWaitlistSchema } from './schemas';

export function createWaitlistRoutes() {
  const routes = new Hono<AppEnv>();

  routes.post('/', requireDb('Waitlist'), async (c) => {
    const body = await parseBody(c, joinWaitlistSchema);
    try {
      await createWaitlistRepository(dbOf(c)).insert(body);
      return c.json({ ok: true, message: "You're on the list." }, 201);
    } catch (err) {
      console.error(`[${c.get('requestId')}] waitlist/join failed:`, err instanceof Error ? err.message : 'unknown error');
      return c.json({ ok: false, error: 'Could not join the waitlist. Please try again.' }, 500);
    }
  });

  return routes;
}

export function createAdminWaitlistRoutes() {
  const routes = new Hono<AppEnv>();

  routes.get('/waitlist', requireAdmin(), async (c) => {
    const { limit, offset } = paginationSchema.parse(c.req.query());
    try {
      const { total, entries } = await createWaitlistRepository(dbOf(c)).list(limit, offset);
      return c.json({ ok: true, total, entries });
    } catch (err) {
      console.error(`[${c.get('requestId')}] admin/waitlist failed:`, err instanceof Error ? err.message : 'unknown error');
      return c.json({ ok: false, error: 'Could not load the waitlist.' }, 500);
    }
  });

  routes.post('/waitlist/:id/mail', requireAdmin(), async (c) => {
    const { subject, body: text } = await parseBody(c, adminMailSchema);
    const apiKey = c.env.RESEND_API_KEY;
    const from = c.env.MAIL_FROM;
    if (!apiKey || !from) {
      throw new HttpError(503, 'Mail is not configured.');
    }
    const repo = createWaitlistRepository(dbOf(c));
    const entry = await repo.findById(c.req.param('id'));
    if (!entry) {
      return c.json({ ok: false, error: 'Waitlist entry not found.' }, 404);
    }
    const config: MailConfig = { apiKey, from };
    const sent = await sendWaitlistMail(config, entry.email, subject, text);
    if (!sent.ok) {
      console.error(`[${c.get('requestId')}] admin/waitlist mail failed: provider status ${sent.providerStatus}`);
      throw new HttpError(502, 'Mail provider rejected the message.');
    }
    const mailedAt = new Date().toISOString();
    await repo.stampMailed(entry.id, mailedAt);
    return c.json({ ok: true, mailedAt });
  });

  return routes;
}
