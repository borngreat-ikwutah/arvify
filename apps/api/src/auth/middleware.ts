import type { Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import { getCaller } from '../auth';
import { HttpError } from '../lib/errors';
import type { AppEnv } from '../lib/env';

export function requireDb(store: string) {
  return createMiddleware<AppEnv>(async (c, next) => {
    if (!c.get('db')) {
      return c.json({ ok: false, error: `${store} store not configured.` }, 503);
    }
    await next();
  });
}

export function requireCaller(message: string) {
  return createMiddleware<AppEnv>(async (c, next) => {
    const caller = await getCaller(c.req.raw);
    if (!caller) {
      return c.json({ ok: false, error: message }, 401);
    }
    c.set('caller', caller);
    await next();
  });
}

export function requireAdmin() {
  return createMiddleware<AppEnv>(async (c, next) => {
    if (!c.get('db')) {
      return c.json({ ok: false, error: 'Waitlist store not configured.' }, 503);
    }
    const caller = await getCaller(c.req.raw);
    if (!caller) {
      return c.json({ ok: false, error: 'Sign in to view the waitlist.' }, 401);
    }
    const allowed = (c.env.ADMIN_EMAILS ?? '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    if (allowed.length === 0) {
      return c.json({ ok: false, error: 'Admin access is not configured.' }, 503);
    }
    if (!caller.email || !allowed.includes(caller.email)) {
      return c.json({ ok: false, error: 'Admin access required.' }, 403);
    }
    c.set('caller', caller);
    await next();
  });
}

export function dbOf(c: Context<AppEnv>): NonNullable<AppEnv['Variables']['db']> {
  const db = c.get('db');
  if (!db) throw new HttpError(503, 'Store not configured.');
  return db;
}
