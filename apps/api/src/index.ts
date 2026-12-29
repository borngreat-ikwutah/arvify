import { Hono, type Context } from 'hono';
import { cors } from 'hono/cors';
import { getAuth, getCaller, type VerifiedCaller } from './auth';
import { getDb, isDbConfigured, setDbBinding } from '@arvify/db/client';
import { desc, eq, or, sql } from 'drizzle-orm';
import { users, waitlistEntries } from '@arvify/db/schema/users';
import { randomUUID } from 'node:crypto';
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
    credentials: true,
    origin: (origin, c) => {
      const allowed =
        (c.env as { WEB_ORIGIN?: string } | undefined)?.WEB_ORIGIN ??
        process.env.WEB_ORIGIN ??
        'http://localhost:3000';
      return origin === allowed ? allowed : undefined;
    },
  }),
);

// On Cloudflare Workers the database is the D1 binding (see wrangler.toml);
// the binding is injected per request. Run locally with `wrangler dev`.
app.use('*', async (c, next) => {
  const db = (c.env as { DB?: D1Database } | undefined)?.DB;
  if (db) {
    setDbBinding(db);
  }
  await next();
});

app.get('/api/health', async (c) => {
  if (!isDbConfigured()) {
    return c.json({ ok: true, service: '@arvify/api', database: 'unconfigured' });
  }
  try {
    await getDb().run(sql`SELECT 1`);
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

const MAX_SHORT_TEXT = 128;
const MAX_DESCRIPTION = 500;
const MAX_IDEMPOTENCY_KEY = 128;
const MAX_PAYLOAD_KEYS = 20;
const MAX_PAYLOAD_BYTES = 16384;
const MAX_WAITLIST_MESSAGE = 1000;
const MAX_MAIL_SUBJECT = 200;
const MAX_MAIL_BODY = 5000;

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

// ---- Waitlist (public) ----
app.post('/api/waitlist', async (c) => {
  if (!isDbConfigured()) {
    return c.json({ ok: false, error: 'Waitlist store not configured.' }, 503);
  }
  const body = await c.req.json().catch(() => ({}));
  const email = str(body.email).toLowerCase();
  const planInterest = str(body.planInterest).slice(0, MAX_SHORT_TEXT) || 'builder';
  const message = str(body.message);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return c.json({ ok: false, error: 'Enter a valid email address.' }, 400);
  }
  if (message.length > MAX_WAITLIST_MESSAGE) {
    return c.json({ ok: false, error: 'Message is too long.' }, 400);
  }
  try {
    await getDb()
      .insert(waitlistEntries)
      .values({ id: randomUUID(), email, planInterest, message })
      .onConflictDoNothing({ target: waitlistEntries.email });
    return c.json({ ok: true, message: "You're on the list." }, 201);
  } catch (err) {
    console.error('waitlist/join failed:', err instanceof Error ? err.message : 'unknown error');
    return c.json({ ok: false, error: 'Could not join the waitlist. Please try again.' }, 500);
  }
});

async function requireCaller(c: Context<Env>, message: string) {
  const caller = await getCaller(c.req.raw);
  if (!caller) return c.json({ ok: false, error: message }, 401);
  c.set('caller', caller);
  return null;
}

function creditsStoreMissing(c: Context<Env>) {
  return !isDbConfigured() ? c.json({ ok: false, error: 'Credits store not configured.' }, 503) : null;
}
function connectionsStoreMissing(c: Context<Env>) {
  return !isDbConfigured() || !isEncryptionConfigured()
    ? c.json({ ok: false, error: 'Connections store not configured.' }, 503)
    : null;
}

// ---- Admin waitlist ----
// Admin identity is an email allowlist (ADMIN_EMAILS, comma separated).
// Unset means no admins: the endpoints fail closed with 503.
function adminEmails(c: Context<Env>): string[] {
  const raw =
    (c.env as { ADMIN_EMAILS?: string } | undefined)?.ADMIN_EMAILS ?? process.env.ADMIN_EMAILS ?? '';
  return raw.split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
}

async function requireAdmin(c: Context<Env>) {
  if (!isDbConfigured()) {
    return c.json({ ok: false, error: 'Waitlist store not configured.' }, 503);
  }
  const caller = await getCaller(c.req.raw);
  if (!caller) {
    return c.json({ ok: false, error: 'Sign in to view the waitlist.' }, 401);
  }
  const allowed = adminEmails(c);
  if (allowed.length === 0) {
    return c.json({ ok: false, error: 'Admin access is not configured.' }, 503);
  }
  if (!caller.email || !allowed.includes(caller.email)) {
    return c.json({ ok: false, error: 'Admin access required.' }, 403);
  }
  c.set('caller', caller);
  return null;
}

app.get('/api/admin/waitlist', async (c) => {
  const denied = await requireAdmin(c);
  if (denied) return denied;
  try {
    const limit = Math.min(100, Math.max(1, Math.floor(Number(c.req.query('limit'))) || 50));
    const offset = Math.max(0, Math.floor(Number(c.req.query('offset'))) || 0);
    const db = getDb();
    const rows = await db
      .select({
        id: waitlistEntries.id,
        email: waitlistEntries.email,
        planInterest: waitlistEntries.planInterest,
        message: waitlistEntries.message,
        mailedAt: waitlistEntries.mailedAt,
        createdAt: waitlistEntries.createdAt,
        userId: users.id,
        userDisplayName: users.displayName,
        userUsername: users.username,
        userEmail: users.email,
        userAvatarUrl: users.avatarUrl
      })
      .from(waitlistEntries)
      .leftJoin(
        users,
        or(eq(users.id, waitlistEntries.userId), eq(users.email, waitlistEntries.email))
      )
      .orderBy(desc(waitlistEntries.createdAt))
      .limit(limit)
      .offset(offset);
    const [{ total }] = await db
      .select({ total: sql<number>`count(*)` })
      .from(waitlistEntries);
    return c.json({
      ok: true,
      total: Number(total),
      entries: rows.map((r) => ({
        id: r.id,
        email: r.email,
        planInterest: r.planInterest,
        message: r.message,
        mailedAt: r.mailedAt,
        createdAt: r.createdAt,
        user: r.userId
          ? {
              id: r.userId,
              displayName: r.userDisplayName,
              username: r.userUsername,
              email: r.userEmail,
              avatarUrl: r.userAvatarUrl
            }
          : null
      }))
    });
  } catch (err) {
    console.error('admin/waitlist failed:', err instanceof Error ? err.message : 'unknown error');
    return c.json({ ok: false, error: 'Could not load the waitlist.' }, 500);
  }
});

app.post('/api/admin/waitlist/:id/mail', async (c) => {
  const denied = await requireAdmin(c);
  if (denied) return denied;
  const body = await c.req.json().catch(() => ({}));
  const subject = str(body.subject);
  const text = str(body.body);
  if (!subject || subject.length > MAX_MAIL_SUBJECT) {
    return c.json({ ok: false, error: 'Subject is required and must be 200 characters or fewer.' }, 400);
  }
  if (!text || text.length > MAX_MAIL_BODY) {
    return c.json({ ok: false, error: 'Mail body is required and must be 5000 characters or fewer.' }, 400);
  }
  const env = c.env as
    | { RESEND_API_KEY?: string; MAIL_FROM?: string }
    | undefined;
  const apiKey = env?.RESEND_API_KEY ?? process.env.RESEND_API_KEY;
  const from = env?.MAIL_FROM ?? process.env.MAIL_FROM;
  if (!apiKey || !from) {
    return c.json({ ok: false, error: 'Mail is not configured.' }, 503);
  }
  try {
    const db = getDb();
    const [entry] = await db
      .select({ id: waitlistEntries.id, email: waitlistEntries.email })
      .from(waitlistEntries)
      .where(eq(waitlistEntries.id, c.req.param('id')))
      .limit(1);
    if (!entry) {
      return c.json({ ok: false, error: 'Waitlist entry not found.' }, 404);
    }
    const sent = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${apiKey}`,
        'content-type': 'application/json'
      },
      body: JSON.stringify({ from, to: [entry.email], subject, text }),
      signal: AbortSignal.timeout(15_000)
    });
    if (!sent.ok) {
      console.error(`admin/waitlist mail failed: provider status ${sent.status}`);
      return c.json({ ok: false, error: 'Mail provider rejected the message.' }, 502);
    }
    const mailedAt = new Date().toISOString();
    await db
      .update(waitlistEntries)
      .set({ mailedAt })
      .where(eq(waitlistEntries.id, entry.id));
    return c.json({ ok: true, mailedAt });
  } catch (err) {
    console.error('admin/waitlist mail failed:', err instanceof Error ? err.message : 'unknown error');
    return c.json({ ok: false, error: 'Could not send mail.' }, 500);
  }
});

// ---- Credits (port of apps/web /api/credits/*) ----
app.get('/api/credits/balance', async (c) => {
  const missing = creditsStoreMissing(c);
  if (missing) return missing;
  const denied = await requireCaller(c, 'Sign in to view your credits.');
  if (denied) return denied;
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
  const missing = creditsStoreMissing(c);
  if (missing) return missing;
  const denied = await requireCaller(c, 'Sign in to view your credits.');
  if (denied) return denied;
  try {
    const limitParam = Number(c.req.query('limit'));
    return c.json({ ok: true, transactions: await listTransactions(c.get('caller').uid, limitParam || 25) });
  } catch (err) {
    console.error('credits/transactions failed:', err instanceof Error ? err.message : 'unknown error');
    return c.json({ ok: false, error: 'Could not load your transactions. Please try again.' }, 500);
  }
});

app.post('/api/credits/spend', async (c) => {
  const missing = creditsStoreMissing(c);
  if (missing) return missing;
  const denied = await requireCaller(c, 'Sign in to spend credits.');
  if (denied) return denied;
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
  if (description.length > MAX_DESCRIPTION) return c.json({ ok: false, error: 'description is too long.' }, 400);
  if (idempotencyKey.length > MAX_IDEMPOTENCY_KEY) return c.json({ ok: false, error: 'idempotencyKey is too long.' }, 400);
  if (relatedId && relatedId.length > MAX_SHORT_TEXT) return c.json({ ok: false, error: 'relatedId is too long.' }, 400);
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
  const keys = Object.keys(candidate as Record<string, unknown>);
  if (keys.length === 0 || keys.length > MAX_PAYLOAD_KEYS) return null;
  if (JSON.stringify(candidate).length > MAX_PAYLOAD_BYTES) return null;
  return candidate as Record<string, unknown>;
}

app.get('/api/connections', async (c) => {
  const missing = connectionsStoreMissing(c);
  if (missing) return missing;
  const denied = await requireCaller(c, 'Sign in to view your connections.');
  if (denied) return denied;
  try {
    return c.json({ ok: true, connections: await listConnections(c.get('caller').uid) });
  } catch (err) {
    console.error('connections/list failed:', err instanceof Error ? err.message : 'unknown error');
    return c.json({ ok: false, error: 'Could not load your connections. Please try again.' }, 500);
  }
});

app.post('/api/connections', async (c) => {
  const missing = connectionsStoreMissing(c);
  if (missing) return missing;
  const denied = await requireCaller(c, 'Sign in to save a connection.');
  if (denied) return denied;
  const body = await c.req.json().catch(() => ({}));
  const appId = str(body.appId);
  const name = str(body.name);
  const payload = payloadFromBody(body);
  if (!appId) return c.json({ ok: false, error: 'appId is required.' }, 400);
  if (!name) return c.json({ ok: false, error: 'name is required.' }, 400);
  if (name.length > MAX_SHORT_TEXT) return c.json({ ok: false, error: 'name is too long.' }, 400);
  if (!payload) return c.json({ ok: false, error: 'payload object is required.' }, 400);
  if (appId.length > MAX_SHORT_TEXT) return c.json({ ok: false, error: 'appId is too long.' }, 400);
  if (name.length > MAX_SHORT_TEXT) return c.json({ ok: false, error: 'name is too long.' }, 400);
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
  const missing = connectionsStoreMissing(c);
  if (missing) return missing;
  const denied = await requireCaller(c, 'Sign in to update a connection.');
  if (denied) return denied;
  const body = await c.req.json().catch(() => ({}));
  const id = str(body.id);
  const name = str(body.name);
  if (!id) return c.json({ ok: false, error: 'id is required.' }, 400);
  if (!name) return c.json({ ok: false, error: 'name is required.' }, 400);
  if (name.length > MAX_SHORT_TEXT) return c.json({ ok: false, error: 'name is too long.' }, 400);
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
  const missing = connectionsStoreMissing(c);
  if (missing) return missing;
  const denied = await requireCaller(c, 'Sign in to delete a connection.');
  if (denied) return denied;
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
  const missing = connectionsStoreMissing(c);
  if (missing) return missing;
  const denied = await requireCaller(c, 'Sign in to view your connections.');
  if (denied) return denied;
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
  const missing = connectionsStoreMissing(c);
  if (missing) return missing;
  const denied = await requireCaller(c, 'Sign in to update a connection.');
  if (denied) return denied;
  const body = await c.req.json().catch(() => ({}));
  const name = str(body.name);
  if (!name) return c.json({ ok: false, error: 'name is required.' }, 400);
  if (name.length > MAX_SHORT_TEXT) return c.json({ ok: false, error: 'name is too long.' }, 400);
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
  const missing = connectionsStoreMissing(c);
  if (missing) return missing;
  const denied = await requireCaller(c, 'Sign in to delete a connection.');
  if (denied) return denied;
  try {
    const deleted = await deleteConnection(c.get('caller').uid, c.req.param('id'));
    if (!deleted) return c.json({ ok: false, error: 'Connection not found.' }, 404);
    return c.json({ ok: true, deleted: true });
  } catch (err) {
    console.error('connections/delete failed:', err instanceof Error ? err.message : 'unknown error');
    return c.json({ ok: false, error: 'Could not delete this connection. Please try again.' }, 500);
  }
});

app.notFound((c) => c.json({ ok: false, error: 'Not found.' }, 404));

app.onError((err, c) => {
  const correlationId = crypto.randomUUID();
  console.error(`[${correlationId}] unhandled error:`, err instanceof Error ? err.message : 'unknown error');
  return c.json({ ok: false, error: 'Internal server error.', correlationId }, 500);
});

export { app };

// Workers entrypoint. The `port` field is honored by Bun's runtime when the
// file is executed directly (`bun src/index.ts`) and ignored by Workers,
// which only uses `fetch`.
export default {
  port: Number(typeof process !== 'undefined' ? process.env.PORT : undefined) || 4000,
  fetch: app.fetch,
};
