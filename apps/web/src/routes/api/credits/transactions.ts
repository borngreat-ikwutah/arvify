import { createFileRoute } from '@tanstack/react-router';
import { verifyFirebaseBearerToken } from '@/server/firebaseAdmin.server';
import { jsonResponse } from '@/server/http.server';
import { isDbConfigured } from '@/server/db/client';
import { listTransactions } from '@/server/credits/service';

export const Route = createFileRoute('/api/credits/transactions')({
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
          const limitParam = Number(new URL(request.url).searchParams.get('limit'));
          const transactions = await listTransactions(caller.uid, limitParam || 25);
          return jsonResponse({ ok: true, transactions });
        } catch (err) {
          console.error('credits/transactions failed:', err instanceof Error ? err.message : 'unknown error');
          return jsonResponse(
            { ok: false, error: 'Could not load your transactions. Please try again.' },
            500,
          );
        }
      },
    },
  },
});
