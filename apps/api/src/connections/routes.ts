import { Hono } from 'hono';
import { createMiddleware } from 'hono/factory';
import { requireCaller, dbOf } from '../auth/middleware';
import type { AppEnv } from '../lib/env';
import { parseBody } from '../lib/validate';
import { isEncryptionConfigured } from './crypto';
import { createConnectionsRepository } from './repository';
import { createConnectionSchema, renameConnectionSchema } from './schemas';

function requireConnectionsStore() {
  return createMiddleware<AppEnv>(async (c, next) => {
    if (!c.get('db') || !isEncryptionConfigured()) {
      return c.json({ ok: false, error: 'Connections store not configured.' }, 503);
    }
    await next();
  });
}

export function createConnectionsRoutes() {
  const routes = new Hono<AppEnv>();
  routes.use(requireConnectionsStore());

  routes.get('/', requireCaller('Sign in to view your connections.'), async (c) => {
    const repo = createConnectionsRepository(dbOf(c));
    try {
      return c.json({ ok: true, connections: await repo.listConnections(c.get('caller').uid) });
    } catch (err) {
      console.error(`[${c.get('requestId')}] connections/list failed:`, err instanceof Error ? err.message : 'unknown error');
      return c.json({ ok: false, error: 'Could not load your connections. Please try again.' }, 500);
    }
  });

  routes.post('/', requireCaller('Sign in to save a connection.'), async (c) => {
    const body = await parseBody(c, createConnectionSchema);
    const caller = c.get('caller');
    const repo = createConnectionsRepository(dbOf(c));
    try {
      const connection = await repo.createConnection(
        caller.uid,
        { appId: body.appId, name: body.name, payload: body.payload as Record<string, unknown> },
        { displayName: caller.name, email: caller.email }
      );
      return c.json({ ok: true, connection }, 201);
    } catch (err) {
      console.error(`[${c.get('requestId')}] connections/create failed:`, err instanceof Error ? err.message : 'unknown error');
      return c.json({ ok: false, error: 'Could not save this connection. Please try again.' }, 500);
    }
  });

  routes.get('/:id', requireCaller('Sign in to view your connections.'), async (c) => {
    const repo = createConnectionsRepository(dbOf(c));
    try {
      const connection = await repo.getConnection(c.get('caller').uid, c.req.param('id'));
      if (!connection) return c.json({ ok: false, error: 'Connection not found.' }, 404);
      return c.json({ ok: true, connection });
    } catch (err) {
      console.error(`[${c.get('requestId')}] connections/get failed:`, err instanceof Error ? err.message : 'unknown error');
      return c.json({ ok: false, error: 'Could not load this connection. Please try again.' }, 500);
    }
  });

  routes.patch('/:id', requireCaller('Sign in to update a connection.'), async (c) => {
    const { name } = await parseBody(c, renameConnectionSchema);
    const repo = createConnectionsRepository(dbOf(c));
    try {
      const connection = await repo.renameConnection(c.get('caller').uid, c.req.param('id'), name);
      if (!connection) return c.json({ ok: false, error: 'Connection not found.' }, 404);
      return c.json({ ok: true, connection });
    } catch (err) {
      console.error(`[${c.get('requestId')}] connections/rename failed:`, err instanceof Error ? err.message : 'unknown error');
      return c.json({ ok: false, error: 'Could not update this connection. Please try again.' }, 500);
    }
  });

  routes.delete('/:id', requireCaller('Sign in to delete a connection.'), async (c) => {
    const repo = createConnectionsRepository(dbOf(c));
    try {
      const deleted = await repo.deleteConnection(c.get('caller').uid, c.req.param('id'));
      if (!deleted) return c.json({ ok: false, error: 'Connection not found.' }, 404);
      return c.json({ ok: true, deleted: true });
    } catch (err) {
      console.error(`[${c.get('requestId')}] connections/delete failed:`, err instanceof Error ? err.message : 'unknown error');
      return c.json({ ok: false, error: 'Could not delete this connection. Please try again.' }, 500);
    }
  });

  return routes;
}
