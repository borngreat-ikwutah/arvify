import { Hono, type Context } from 'hono';
import { requireCaller, requireDb, dbOf } from '../auth/middleware';
import type { AppEnv } from '../lib/env';
import { HttpError } from '../lib/errors';
import { createCollabService, type CollabCaller } from '../collab/service';
import { signRealtimeTicket, verifyRealtimeTicket } from './ticket';

/**
 * Mounted at /api/workspaces alongside collab routes:
 * - POST /:workspaceId/realtime-ticket — signed-in member/owner only;
 *   mints the 60s HMAC ticket the browser presents on upgrade.
 * - GET /:workspaceId/realtime — WebSocket upgrade. No ticket, no
 *   upgrade: signature + expiry are verified, membership re-checked,
 *   then the request is handed to the per-workspace Durable Object
 *   with identity headers only this Worker can set.
 */

function callerOf(c: Context<AppEnv>): CollabCaller {
  const caller = c.get('caller');
  return { uid: caller.uid, name: caller.name, email: caller.email };
}

function secretOf(c: Context<AppEnv>): string {
  return c.env.BETTER_AUTH_SECRET ?? process.env.BETTER_AUTH_SECRET ?? '';
}

export function createRealtimeRoutes() {
  const routes = new Hono<AppEnv>();
  routes.use(requireDb('Realtime'));

  routes.post(
    '/:workspaceId/realtime-ticket',
    requireCaller('Sign in to connect to realtime updates.'),
    async (c) => {
      const secret = secretOf(c);
      if (!secret) return c.json({ ok: false, error: 'Realtime tickets are not configured.' }, 503);
      const caller = callerOf(c);
      const svc = createCollabService(dbOf(c));
      try {
        await svc.assertWorkspaceMember(caller, c.req.param('workspaceId'));
      } catch (err) {
        if (err instanceof HttpError) throw err;
        console.error(`[${c.get('requestId')}] realtime/ticket failed:`, err instanceof Error ? err.message : 'unknown error');
        return c.json({ ok: false, error: 'Could not issue a realtime ticket. Please try again.' }, 500);
      }
      const { ticket, expiresAt } = await signRealtimeTicket(secret, {
        workspaceId: c.req.param('workspaceId'),
        uid: caller.uid,
        name: caller.name,
        email: caller.email
      });
      return c.json({ ok: true, ticket, expiresAt });
    }
  );

  routes.get('/:workspaceId/realtime', async (c) => {
    const workspaceId = c.req.param('workspaceId');
    const secret = secretOf(c);
    if (!secret) return c.json({ ok: false, error: 'Realtime tickets are not configured.' }, 503);
    const ticket = c.req.query('ticket') ?? '';
    if (!ticket) return c.json({ ok: false, error: 'Sign in to connect to realtime updates.' }, 401);
    const payload = await verifyRealtimeTicket(secret, ticket, workspaceId);
    if (!payload) return c.json({ ok: false, error: 'Realtime ticket is invalid or expired.' }, 401);

    const realtime = c.env.REALTIME;
    if (!realtime) return c.json({ ok: false, error: 'Realtime is not configured.' }, 503);

    const svc = createCollabService(dbOf(c));
    try {
      await svc.assertWorkspaceMember({ uid: payload.uid }, workspaceId);
    } catch (err) {
      if (err instanceof HttpError) return c.json({ ok: false, error: err.clientMessage }, err.status === 404 ? 404 : 403);
      console.error(`[${c.get('requestId')}] realtime/upgrade failed:`, err instanceof Error ? err.message : 'unknown error');
      return c.json({ ok: false, error: 'Could not connect to realtime updates.' }, 500);
    }

    const headers = new Headers();
    headers.set('Upgrade', 'websocket');
    headers.set('x-arvify-uid', payload.uid);
    if (payload.name) headers.set('x-arvify-name', payload.name);
    if (payload.email) headers.set('x-arvify-email', payload.email);
    const stub = realtime.get(realtime.idFromName(workspaceId));
    return stub.fetch(new Request('https://realtime/', { headers }));
  });

  return routes;
}
