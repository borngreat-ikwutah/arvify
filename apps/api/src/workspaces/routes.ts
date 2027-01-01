import { Hono } from 'hono';
import { requireCaller, requireDb, dbOf } from '../auth/middleware';
import type { AppEnv } from '../lib/env';
import { HttpError } from '../lib/errors';
import { parseBody } from '../lib/validate';
import { createWorkspaceService } from './service';
import { createWorkspaceSchema, updateWorkspaceSchema } from './schemas';

export function createWorkspaceRoutes() {
  const routes = new Hono<AppEnv>();
  routes.use(requireDb('Workspaces'));

  routes.get('/', requireCaller('Sign in to view your workspaces.'), async (c) => {
    const svc = createWorkspaceService(dbOf(c));
    try {
      return c.json({ ok: true, workspaces: await svc.listForUser(c.get('caller').uid) });
    } catch (err) {
      if (err instanceof HttpError) throw err;
      console.error(`[${c.get('requestId')}] workspaces/list failed:`, err instanceof Error ? err.message : 'unknown error');
      return c.json({ ok: false, error: 'Could not load your workspaces. Please try again.' }, 500);
    }
  });

  routes.post('/', requireCaller('Sign in to create a workspace.'), async (c) => {
    const body = await parseBody(c, createWorkspaceSchema);
    const caller = c.get('caller');
    const svc = createWorkspaceService(dbOf(c));
    try {
      const workspace = await svc.createForUser(caller.uid, body, { displayName: caller.name, email: caller.email });
      return c.json({ ok: true, workspace }, 201);
    } catch (err) {
      if (err instanceof HttpError) throw err;
      console.error(`[${c.get('requestId')}] workspaces/create failed:`, err instanceof Error ? err.message : 'unknown error');
      return c.json({ ok: false, error: 'Could not create this workspace. Please try again.' }, 500);
    }
  });

  routes.get('/:id', requireCaller('Sign in to view this workspace.'), async (c) => {
    const svc = createWorkspaceService(dbOf(c));
    try {
      return c.json({ ok: true, workspace: await svc.getForUser(c.get('caller').uid, c.req.param('id')) });
    } catch (err) {
      if (err instanceof HttpError) throw err;
      console.error(`[${c.get('requestId')}] workspaces/get failed:`, err instanceof Error ? err.message : 'unknown error');
      return c.json({ ok: false, error: 'Could not load this workspace. Please try again.' }, 500);
    }
  });

  routes.patch('/:id', requireCaller('Sign in to update this workspace.'), async (c) => {
    const body = await parseBody(c, updateWorkspaceSchema);
    const svc = createWorkspaceService(dbOf(c));
    try {
      return c.json({ ok: true, workspace: await svc.updateForUser(c.get('caller').uid, c.req.param('id'), body) });
    } catch (err) {
      if (err instanceof HttpError) throw err;
      console.error(`[${c.get('requestId')}] workspaces/update failed:`, err instanceof Error ? err.message : 'unknown error');
      return c.json({ ok: false, error: 'Could not update this workspace. Please try again.' }, 500);
    }
  });

  routes.delete('/:id', requireCaller('Sign in to delete this workspace.'), async (c) => {
    const svc = createWorkspaceService(dbOf(c));
    try {
      await svc.deleteForUser(c.get('caller').uid, c.req.param('id'));
      return c.json({ ok: true, deleted: true });
    } catch (err) {
      if (err instanceof HttpError) throw err;
      console.error(`[${c.get('requestId')}] workspaces/delete failed:`, err instanceof Error ? err.message : 'unknown error');
      return c.json({ ok: false, error: 'Could not delete this workspace. Please try again.' }, 500);
    }
  });

  return routes;
}
