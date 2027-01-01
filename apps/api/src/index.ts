import { Hono } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { cors } from 'hono/cors';
import { sql } from 'drizzle-orm';
import { getAuth, getCaller } from './auth';
import { createDb, getDb, isDbConfigured, setDbBinding } from '@arvify/db/client';
import type { AppEnv } from './lib/env';
import { HttpError } from './lib/errors';
import { createCreditsRoutes } from './credits/routes';
import { createConnectionsRoutes } from './connections/routes';
import { createWaitlistRoutes, createAdminWaitlistRoutes } from './waitlist/routes';
import { createCopilotRoutes } from './copilot/routes';
import { createKnowledgeRoutes } from './knowledge/routes';
import { createIntegrationsRoutes } from './integrations/routes';
import { createTemplateRoutes } from './templates/routes';
import { createPublishRoutes } from './publish/routes';
import { createListingsRoutes, createPublicRoutes, createShareRoutes } from './listings/routes';
import { createWorkflowRoutes } from './workflows/routes';
import { createWorkspaceRoutes } from './workspaces/routes';
import { createAgentRoutes } from './agents/routes';
import { createCollabRoutes, createInviteRoutes } from './collab/routes';
import { createRecordsRoutes } from './records/routes';

const app = new Hono<AppEnv>();

app.use(
  '*',
  cors({
    credentials: true,
    origin: (origin, c) => {
      const allowed = c.env.WEB_ORIGIN ?? process.env.WEB_ORIGIN ?? 'http://localhost:3000';
      return origin === allowed ? allowed : undefined;
    }
  })
);

// Per-request context. The database binding arrives on every Worker
// request. The global binding is also set so Better Auth (which reads its
// database at construction) sees the same D1 handle. Domain code uses the
// injected context value, never the global.
app.use('*', async (c, next) => {
  c.set('requestId', crypto.randomUUID());
  const binding = c.env.DB as D1Database | undefined;
  if (binding) {
    setDbBinding(binding);
    c.set('db', createDb(binding));
  }
  await next();
});

app.get('/api/health', async (c) => {
  const db = c.get('db');
  if (!db) {
    return c.json({ ok: true, service: '@arvify/api', database: 'unconfigured' });
  }
  try {
    await db.run(sql`SELECT 1`);
    return c.json({ ok: true, service: '@arvify/api', database: 'ok' });
  } catch {
    return c.json({ ok: false, service: '@arvify/api', database: 'error' }, 503);
  }
});

// Session probe for the web Worker. The get-session auth endpoint returns
// null for bearer-only requests, so web route guards verify through here.
app.get('/api/session', async (c) => {
  const caller = await getCaller(c.req.raw);
  if (!caller) {
    return c.json({ ok: false, error: 'Not signed in.' }, 401);
  }
  return c.json({ ok: true, user: caller });
});

app.all('/api/auth/*', async (c) => {
  if (!isDbConfigured()) {
    return c.json({ ok: false, error: 'Auth store not configured.' }, 503);
  }
  return getAuth().handler(c.req.raw);
});

app.route('/api/credits', createCreditsRoutes());
app.route('/api/connections', createConnectionsRoutes());
app.route('/api/waitlist', createWaitlistRoutes());
app.route('/api/admin', createAdminWaitlistRoutes());
app.route('/api/copilot', createCopilotRoutes());
app.route('/api/knowledge', createKnowledgeRoutes());
app.route('/api/integrations', createIntegrationsRoutes());
app.route('/api/templates', createTemplateRoutes());
app.route('/api/publish', createPublishRoutes());
app.route('/api/publish', createListingsRoutes());
app.route('/api/public', createPublicRoutes());
app.route('/api/workflows', createWorkflowRoutes());
app.route('/api/workflows', createShareRoutes());
app.route('/api/workspaces', createWorkspaceRoutes());
app.route('/api/workspaces', createCollabRoutes());
app.route('/api/invites', createInviteRoutes());
app.route('/api/records', createRecordsRoutes());
app.route('/api/agents', createAgentRoutes());

app.notFound((c) => c.json({ ok: false, error: 'Not found.' }, 404));

app.onError((err, c) => {
  const requestId = c.get('requestId');
  if (err instanceof HttpError) {
    return c.json({ ok: false, error: err.clientMessage }, err.status as ContentfulStatusCode);
  }
  console.error(`[${requestId}] unhandled error:`, err instanceof Error ? err.message : 'unknown error');
  return c.json({ ok: false, error: 'Internal server error.', correlationId: requestId }, 500);
});

export { app };

export default {
  port: Number(process.env.PORT ?? 4000),
  fetch: app.fetch
};
