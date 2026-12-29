import { createFileRoute } from '@tanstack/react-router';
import { verifyFirebaseBearerToken } from '@/server/firebaseAdmin.server';
import { jsonResponse } from '@/server/http.server';
import { isDbConfigured } from '@/server/db/client';
import { spendCredits } from '@/server/credits/service';

export const Route = createFileRoute('/api/credits/spend')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const caller = await verifyFirebaseBearerToken(request);
        if (!caller) {
          return jsonResponse({ ok: false, error: 'Sign in to spend credits.' }, 401);
        }
        if (!isDbConfigured()) {
          return jsonResponse({ ok: false, error: 'Credits store not configured.' }, 503);
        }

        const body: Record<string, unknown> = await request.json().catch(() => ({}));
        const amount = body.amount;
        const description = typeof body.description === 'string' ? body.description.trim() : '';
        const idempotencyKey =
          typeof body.idempotencyKey === 'string' ? body.idempotencyKey.trim() : '';
        const relatedId = typeof body.relatedId === 'string' ? body.relatedId.trim() : null;

        if (typeof amount !== 'number' || !Number.isInteger(amount) || amount <= 0) {
          return jsonResponse({ ok: false, error: 'amount must be a positive integer.' }, 400);
        }
        if (!description) {
          return jsonResponse({ ok: false, error: 'description is required.' }, 400);
        }
        if (!idempotencyKey) {
          return jsonResponse({ ok: false, error: 'idempotencyKey is required.' }, 400);
        }

        try {
          const result = await spendCredits(
            caller.uid,
            { amount, description, idempotencyKey, relatedId },
            { displayName: caller.name, email: caller.email },
          );
          if (!result.ok) {
            return jsonResponse(
              { ok: false, error: 'Insufficient credits.', balance: result.balance },
              402,
            );
          }
          return jsonResponse({
            ok: true,
            balance: result.balance,
            transaction: result.transaction,
            duplicate: result.duplicate,
          });
        } catch (err) {
          console.error('credits/spend failed:', err instanceof Error ? err.message : 'unknown error');
          return jsonResponse({ ok: false, error: 'Could not spend credits. Please try again.' }, 500);
        }
      },
    },
  },
});
