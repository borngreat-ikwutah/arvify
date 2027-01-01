import { Hono } from 'hono';
import { requireCaller, requireDb, dbOf } from '../auth/middleware';
import type { AppEnv } from '../lib/env';
import { HttpError } from '../lib/errors';
import { parseBody } from '../lib/validate';
import { createListingService, ScanBlockedError } from './service';
import { publishSchema, shareWorkflowSchema, unpublishSchema } from './schemas';

function respondScanOrError(
  c: import('hono').Context<AppEnv>,
  err: unknown,
  fallback: string,
  label: string
): Response {
  if (err instanceof ScanBlockedError) {
    return c.json({ ok: false, error: err.clientMessage, findings: err.findings }, 422);
  }
  if (err instanceof HttpError) throw err;
  console.error(
    `[${c.get('requestId')}] ${label} failed:`,
    err instanceof Error ? err.message : 'unknown error'
  );
  return c.json({ ok: false, error: fallback }, 500);
}

/** POST /api/publish (+ /unpublish). Mounted at /api/publish alongside publish-check. */
export function createListingsRoutes() {
  const routes = new Hono<AppEnv>();
  routes.use(requireDb('Publish'));

  routes.post(
    '/',
    requireCaller('Sign in to publish this repository.'),
    async (c) => {
      const body = await parseBody(c, publishSchema);
      const svc = createListingService(dbOf(c));
      try {
        const result = await svc.publish(c.get('caller').uid, body);
        return c.json({ ok: true, ...result });
      } catch (err) {
        return respondScanOrError(c, err, 'Publish verification failed. Please try again.', 'publish');
      }
    }
  );

  routes.post(
    '/unpublish',
    requireCaller('Sign in to unpublish this repository.'),
    async (c) => {
      const body = await parseBody(c, unpublishSchema);
      const svc = createListingService(dbOf(c));
      try {
        const result = await svc.unpublish(c.get('caller').uid, body.workspaceId);
        return c.json({ ok: true, ...result });
      } catch (err) {
        return respondScanOrError(c, err, 'Could not unpublish this repository. Please try again.', 'publish/unpublish');
      }
    }
  );

  return routes;
}

/** POST /api/workflows/:id/share. Mounted at /api/workflows. */
export function createShareRoutes() {
  const routes = new Hono<AppEnv>();
  routes.use(requireDb('Workflows'));

  routes.post(
    '/:id/share',
    requireCaller('Please sign in to share this workflow online.'),
    async (c) => {
      const body = await parseBody(c, shareWorkflowSchema);
      const svc = createListingService(dbOf(c));
      try {
        const result = await svc.shareWorkflow(c.get('caller').uid, c.req.param('id'), body);
        return c.json({ ok: true, ...result });
      } catch (err) {
        return respondScanOrError(c, err, 'Could not update sharing settings. Please try again.', 'workflows/share');
      }
    }
  );

  return routes;
}

/** Public reads. Mounted at /api/public. No auth; requireDb only. */
export function createPublicRoutes() {
  const routes = new Hono<AppEnv>();
  routes.use(requireDb('Public'));

  routes.get('/explore', async (c) => {
    const svc = createListingService(dbOf(c));
    try {
      const { workflows, workspaces } = await svc.explore();
      return c.json({ ok: true, workflows, workspaces });
    } catch (err) {
      if (err instanceof HttpError) throw err;
      console.error(`[${c.get('requestId')}] public/explore failed:`, err instanceof Error ? err.message : 'unknown error');
      return c.json({ ok: false, error: 'Failed to load community projects. Please try again.' }, 500);
    }
  });

  routes.get('/workflows/:id', async (c) => {
    const svc = createListingService(dbOf(c));
    try {
      return c.json({ ok: true, workflow: await svc.getPublicWorkflow(c.req.param('id')) });
    } catch (err) {
      if (err instanceof HttpError) throw err;
      console.error(`[${c.get('requestId')}] public/workflows/get failed:`, err instanceof Error ? err.message : 'unknown error');
      return c.json({ ok: false, error: 'Failed to load shared workflow. Please try again.' }, 500);
    }
  });

  routes.get('/workspaces/:id', async (c) => {
    const svc = createListingService(dbOf(c));
    try {
      const { workspace, workflows } = await svc.getPublicWorkspace(c.req.param('id'));
      return c.json({ ok: true, workspace, workflows });
    } catch (err) {
      if (err instanceof HttpError) throw err;
      console.error(`[${c.get('requestId')}] public/workspaces/get failed:`, err instanceof Error ? err.message : 'unknown error');
      return c.json({ ok: false, error: 'Failed to load shared project. Please try again.' }, 500);
    }
  });

  return routes;
}
