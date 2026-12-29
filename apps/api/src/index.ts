import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { getAuth, getCaller, type VerifiedCaller } from './auth';
import { isDbConfigured, setDbConnectionString } from '@arvify/db/client';
import {
  ensureDailyRefill,
  ensureWelcomeBonus,
  getBalance,
  listTransactions,
  spendCredits,
} from './credits/service';
import { isEncryptionConfigured } from './connections/crypto';
import {
  createConnection,
  deleteConnection,
  getConnection,
  listConnections,
  renameConnection,
} from './connections/repository';

type Env = { Variables: { caller: VerifiedCaller } };

const app = new Hono<Env>();

app.use(
  '*',
  cors({
    origin: (_origin, c) =>
      (c.env as { WEB_ORIGIN?: string } | undefined)?.WEB_ORIGIN ??
      process.env.WEB_ORIGIN ??
      'http://localhost:3000',
  }),
);

// On Cloudflare Workers the Postgres connection comes from the Hyperdrive
// binding (created by the account owner); locally/Bun it falls back to
// DATABASE_URL. See wrangler.toml.
app.use('*', async (c, next) => {
  const hyperdrive = (c.env as { HYPERDRIVE?: { connectionString?: string } } | undefined)?.HYPERDRIVE;
  if (hyperdrive?.connectionString) {
    setDbConnectionString(hyperdrive.connectionString);
  }
  await next();
});

app.get('/api/health', (c) => c.json({ ok: true, service: '@arvify/api' }));

function str(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

// Better Auth endpoints: sign-up/sign-in/email+password, sessions, OAuth.
app.all('/api/auth/*', async (c) => {
  if (!isDbConfigured()) {
    return c.json({ ok: false, error: 'Auth store not configured.' }, 503);
  }
  return getAuth().handler(c.req.raw);
});

async function requireCaller(c: any, message: string) {
  const caller = await getCaller(c.req.raw);
  if (!caller) return c.json({ ok: false, error: message }, 401);
  c.set('caller', caller);
  return null;
}

function creditsStoreMissing(c: any) {
  return !isDbConfigured() ? c.json({ ok: false, error: 'Credits store not configured.' }, 503) : null;
}
function connectionsStoreMissing(c: any) {
  return !isDbConfigured() || !isEncryptionConfigured()
    ? c.json({ ok: false, error: 'Connections store not configured.' }, 503)
    : null;
}

// ---- Credits (port of apps/web /api/credits/*) ----
app.get('/api/credits/balance', async (c) => {
  const denied = await requireCaller(c, 'Sign in to view your credits.');
  if (denied) return denied;
  const missing = creditsStoreMissing(c);
  if (missing) return missing;
  const caller = c.get('caller');
  try {
    const profile = { displayName: caller.name, email: caller.email };
    await ensureWelcomeBonus(caller.uid, profile);
    await ensureDailyRefill(caller.uid, profile);
    return c.json({ ok: true, balance: await getBalance(caller.uid) });
  } catch (err) {
    console.error('credits/balance failed:', err instanceof Error ? err.message : 'unknown error');
    return c.json({ ok: false, error: 'Could not load your credits. Please try again.' }, 500);
  }
});

app.get('/api/credits/transactions', async (c) => {
  const denied = await requireCaller(c, 'Sign in to view your credits.');
  if (denied) return denied;
  const missing = creditsStoreMissing(c);
  if (missing) return missing;
  try {
    const limitParam = Number(c.req.query('limit'));
    return c.json({ ok: true, transactions: await listTransactions(c.get('caller').uid, limitParam || 25) });
  } catch (err) {
    console.error('credits/transactions failed:', err instanceof Error ? err.message : 'unknown error');
    return c.json({ ok: false, error: 'Could not load your transactions. Please try again.' }, 500);
  }
});

app.post('/api/credits/spend', async (c) => {
  const denied = await requireCaller(c, 'Sign in to spend credits.');
  if (denied) return denied;
  const missing = creditsStoreMissing(c);
  if (missing) return missing;
  const body = await c.req.json().catch(() => ({}));
  const amount = body.amount;
  const description = str(body.description);
  const idempotencyKey = str(body.idempotencyKey);
  const relatedId = str(body.relatedId) || null;
  if (typeof amount !== 'number' || !Number.isInteger(amount) || amount <= 0) {
    return c.json({ ok: false, error: 'amount must be a positive integer.' }, 400);
  }
  if (!description) return c.json({ ok: false, error: 'description is required.' }, 400);
  if (!idempotencyKey) return c.json({ ok: false, error: 'idempotencyKey is required.' }, 400);
  const caller = c.get('caller');
  try {
    const result = await spendCredits(
      caller.uid,
      { amount, description, idempotencyKey, relatedId },
      { displayName: caller.name, email: caller.email },
    );
    if (!result.ok) return c.json({ ok: false, error: 'Insufficient credits.', balance: result.balance }, 402);
    return c.json({ ok: true, balance: result.balance, transaction: result.transaction, duplicate: result.duplicate });
  } catch (err) {
    console.error('credits/spend failed:', err instanceof Error ? err.message : 'unknown error');
    return c.json({ ok: false, error: 'Could not spend credits. Please try again.' }, 500);
  }
});

// ---- Connections (port of apps/web /api/connections/*) ----
function payloadFromBody(body: Record<string, unknown>): Record<string, unknown> | null {
  const candidate = body.payload ?? body.secrets;
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return null;
  return Object.keys(candidate as Record<string, unknown>).length > 0
    ? (candidate as Record<string, unknown>)
    : null;
}

app.get('/api/connections', async (c) => {
  const denied = await requireCaller(c, 'Sign in to view your connections.');
  if (denied) return denied;
  const missing = connectionsStoreMissing(c);
  if (missing) return missing;
  try {
    return c.json({ ok: true, connections: await listConnections(c.get('caller').uid) });
  } catch (err) {
    console.error('connections/list failed:', err instanceof Error ? err.message : 'unknown error');
    return c.json({ ok: false, error: 'Could not load your connections. Please try again.' }, 500);
  }
});

app.post('/api/connections', async (c) => {
  const denied = await requireCaller(c, 'Sign in to save a connection.');
  if (denied) return denied;
  const missing = connectionsStoreMissing(c);
  if (missing) return missing;
  const body = await c.req.json().catch(() => ({}));
  const appId = str(body.appId);
  const name = str(body.name);
  const payload = payloadFromBody(body);
  if (!appId) return c.json({ ok: false, error: 'appId is required.' }, 400);
  if (!name) return c.json({ ok: false, error: 'name is required.' }, 400);
  if (!payload) return c.json({ ok: false, error: 'payload object is required.' }, 400);
  const caller = c.get('caller');
  try {
    const connection = await createConnection(
      caller.uid,
      { appId, name, payload },
      { displayName: caller.name, email: caller.email },
    );
    return c.json({ ok: true, connection }, 201);
  } catch (err) {
    console.error('connections/create failed:', err instanceof Error ? err.message : 'unknown error');
    return c.json({ ok: false, error: 'Could not save this connection. Please try again.' }, 500);
  }
});

app.patch('/api/connections', async (c) => {
  const denied = await requireCaller(c, 'Sign in to update a connection.');
  if (denied) return denied;
  const missing = connectionsStoreMissing(c);
  if (missing) return missing;
  const body = await c.req.json().catch(() => ({}));
  const id = str(body.id);
  const name = str(body.name);
  if (!id) return c.json({ ok: false, error: 'id is required.' }, 400);
  if (!name) return c.json({ ok: false, error: 'name is required.' }, 400);
  try {
    const connection = await renameConnection(c.get('caller').uid, id, name);
    if (!connection) return c.json({ ok: false, error: 'Connection not found.' }, 404);
    return c.json({ ok: true, connection });
  } catch (err) {
    console.error('connections/rename failed:', err instanceof Error ? err.message : 'unknown error');
    return c.json({ ok: false, error: 'Could not update this connection. Please try again.' }, 500);
  }
});

app.delete('/api/connections', async (c) => {
  const denied = await requireCaller(c, 'Sign in to delete a connection.');
  if (denied) return denied;
  const missing = connectionsStoreMissing(c);
  if (missing) return missing;
  const body = await c.req.json().catch(() => ({}));
  const id = str(body.id) || str(c.req.query('id'));
  if (!id) return c.json({ ok: false, error: 'id is required.' }, 400);
  try {
    const deleted = await deleteConnection(c.get('caller').uid, id);
    if (!deleted) return c.json({ ok: false, error: 'Connection not found.' }, 404);
    return c.json({ ok: true, deleted: true });
  } catch (err) {
    console.error('connections/delete failed:', err instanceof Error ? err.message : 'unknown error');
    return c.json({ ok: false, error: 'Could not delete this connection. Please try again.' }, 500);
  }
});

app.get('/api/connections/:id', async (c) => {
  const denied = await requireCaller(c, 'Sign in to view your connections.');
  if (denied) return denied;
  const missing = connectionsStoreMissing(c);
  if (missing) return missing;
  try {
    const connection = await getConnection(c.get('caller').uid, c.req.param('id'));
    if (!connection) return c.json({ ok: false, error: 'Connection not found.' }, 404);
    return c.json({ ok: true, connection });
  } catch (err) {
    console.error('connections/get failed:', err instanceof Error ? err.message : 'unknown error');
    return c.json({ ok: false, error: 'Could not load this connection. Please try again.' }, 500);
  }
});

app.patch('/api/connections/:id', async (c) => {
  const denied = await requireCaller(c, 'Sign in to update a connection.');
  if (denied) return denied;
  const missing = connectionsStoreMissing(c);
  if (missing) return missing;
  const body = await c.req.json().catch(() => ({}));
  const name = str(body.name);
  if (!name) return c.json({ ok: false, error: 'name is required.' }, 400);
  try {
    const connection = await renameConnection(c.get('caller').uid, c.req.param('id'), name);
    if (!connection) return c.json({ ok: false, error: 'Connection not found.' }, 404);
    return c.json({ ok: true, connection });
  } catch (err) {
    console.error('connections/rename failed:', err instanceof Error ? err.message : 'unknown error');
    return c.json({ ok: false, error: 'Could not update this connection. Please try again.' }, 500);
  }
});

app.delete('/api/connections/:id', async (c) => {
  const denied = await requireCaller(c, 'Sign in to delete a connection.');
  if (denied) return denied;
  const missing = connectionsStoreMissing(c);
  if (missing) return missing;
  try {
    const deleted = await deleteConnection(c.get('caller').uid, c.req.param('id'));
    if (!deleted) return c.json({ ok: false, error: 'Connection not found.' }, 404);
    return c.json({ ok: true, deleted: true });
  } catch (err) {
    console.error('connections/delete failed:', err instanceof Error ? err.message : 'unknown error');
    return c.json({ ok: false, error: 'Could not delete this connection. Please try again.' }, 500);
  }
});

export { app };

// Workers entrypoint. The `port` field is honored by Bun's runtime when the
// file is executed directly (`bun src/index.ts`) and ignored by Workers,
// which only uses `fetch`.
export default {
  port: Number(typeof process !== 'undefined' ? process.env.PORT : undefined) || 4000,
  fetch: app.fetch,
};
