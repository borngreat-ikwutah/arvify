import { Hono } from 'hono';
import { requireCaller, requireDb, dbOf } from '../auth/middleware';
import type { AppEnv } from '../lib/env';
import { paginationSchema } from '../lib/validate';
import { parseBody } from '../lib/validate';
import { createCreditsService } from './service';
import { spendSchema } from './schemas';

export function createCreditsRoutes() {
  const routes = new Hono<AppEnv>();
  routes.use(requireDb('Credits'));

  routes.get('/balance', requireCaller('Sign in to view your credits.'), async (c) => {
    const caller = c.get('caller');
    const svc = createCreditsService(dbOf(c));
    try {
      const profile = { displayName: caller.name, email: caller.email };
      await svc.ensureWelcomeBonus(caller.uid, profile);
      await svc.ensureDailyRefill(caller.uid, profile);
      return c.json({ ok: true, balance: await svc.getBalance(caller.uid) });
    } catch (err) {
      console.error(`[${c.get('requestId')}] credits/balance failed:`, err instanceof Error ? err.message : 'unknown error');
      return c.json({ ok: false, error: 'Could not load your credits. Please try again.' }, 500);
    }
  });

  routes.get('/transactions', requireCaller('Sign in to view your credits.'), async (c) => {
    const caller = c.get('caller');
    const svc = createCreditsService(dbOf(c));
    try {
      const { limit } = paginationSchema.parse(c.req.query());
      return c.json({ ok: true, transactions: await svc.listTransactions(caller.uid, limit) });
    } catch (err) {
      console.error(`[${c.get('requestId')}] credits/transactions failed:`, err instanceof Error ? err.message : 'unknown error');
      return c.json({ ok: false, error: 'Could not load your transactions. Please try again.' }, 500);
    }
  });

  routes.post('/spend', requireCaller('Sign in to spend credits.'), async (c) => {
    const body = await parseBody(c, spendSchema);
    const caller = c.get('caller');
    const svc = createCreditsService(dbOf(c));
    try {
      const result = await svc.spendCredits(
        caller.uid,
        {
          amount: body.amount,
          description: body.description,
          idempotencyKey: body.idempotencyKey,
          relatedId: body.relatedId
        },
        { displayName: caller.name, email: caller.email }
      );
      if (!result.ok) {
        return c.json({ ok: false, error: 'Insufficient credits.', balance: result.balance }, 402);
      }
      return c.json({ ok: true, balance: result.balance, transaction: result.transaction, duplicate: result.duplicate });
    } catch (err) {
      console.error(`[${c.get('requestId')}] credits/spend failed:`, err instanceof Error ? err.message : 'unknown error');
      return c.json({ ok: false, error: 'Could not spend credits. Please try again.' }, 500);
    }
  });

  return routes;
}
