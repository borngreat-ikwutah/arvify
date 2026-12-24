import { createFileRoute } from '@tanstack/react-router';
import { verifyFirebaseBearerToken } from '@/server/firebaseAdmin.server';
import { jsonResponse } from '@/server/http.server';
import { isDbConfigured } from '@/server/db/client';
import { ensureDailyRefill, ensureWelcomeBonus, getBalance } from '@/server/credits/service';

export const Route = createFileRoute('/api/credits/balance')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const caller = await verifyFirebaseBearerToken(request);
        if (!caller) {
          return jsonResponse({ ok: false, error: 'Sign in to view your credits.' }, 401);
        }
        if (!isDbConfigured()) {
          return jsonResponse({ ok: false, error: 'Credits store not configured.' }, 503);
        }
        try {
          const profile = { displayName: caller.name, email: caller.email };
          await ensureWelcomeBonus(caller.uid, profile);
          await ensureDailyRefill(caller.uid, profile);
          const balance = await getBalance(caller.uid);
          return jsonResponse({ ok: true, balance });
        } catch (err) {
          console.error('credits/balance failed:', err instanceof Error ? err.message : 'unknown error');
          return jsonResponse({ ok: false, error: 'Could not load your credits. Please try again.' }, 500);
        }
      },
    },
  },
});
