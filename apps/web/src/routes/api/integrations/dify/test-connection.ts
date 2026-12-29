import { createFileRoute } from '@tanstack/react-router';
import { verifyFirebaseBearerToken } from '@/server/firebaseAdmin.server';
import {
  createCorrelationId,
  isBlockedUrl,
  isRateLimited,
  jsonResponse,
  logServerError,
} from '@/server/http.server';

export const Route = createFileRoute('/api/integrations/dify/test-connection')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const caller = await verifyFirebaseBearerToken(request);
        if (!caller) {
          return jsonResponse({ ok: false, error: 'Sign in to use integrations.' }, 401);
        }
        if (isRateLimited(caller.uid)) {
          return jsonResponse({ ok: false, error: 'Too many requests. Please wait a moment and try again.' }, 429);
        }
        const body: Record<string, unknown> = await request.json().catch(() => ({}));
        const instanceUrl = typeof body.instanceUrl === 'string' ? body.instanceUrl : undefined;
        const apiKey = typeof body.apiKey === 'string' ? body.apiKey : undefined;

        if (!instanceUrl || !apiKey) {
          return jsonResponse(
            { ok: false, error: 'instanceUrl and apiKey (Console or Service token) are required.' },
            400,
          );
        }
        const check = isBlockedUrl(instanceUrl);
        if (check.blocked) return jsonResponse({ ok: false, error: check.reason }, 400);

        const cleanUrl = instanceUrl.replace(/\/+$/, '').replace(/\/v1$/, '');
        const isServiceKey = body.mode === 'service' || apiKey.trim().startsWith('app-');
        const startTime = performance.now();
        try {
          const endpoint = isServiceKey
            ? `${cleanUrl}/v1/parameters`
            : `${cleanUrl}/console/api/apps?page=1&limit=5`;

          const response = await fetch(endpoint, {
            redirect: 'error',
            method: 'GET',
            headers: { Authorization: `Bearer ${apiKey.trim()}`, Accept: 'application/json' },
            signal: AbortSignal.timeout(12_000),
          });
          const latencyMs = Math.round(performance.now() - startTime);

          if (response.ok) {
            const data = (await response.json().catch(() => ({}))) as { data?: unknown[] };
            const appCount = isServiceKey ? 1 : Array.isArray(data.data) ? data.data.length : 0;
            return jsonResponse({
              ok: true,
              status: 'connected',
              mode: isServiceKey ? 'service' : 'console',
              latencyMs,
              appCount,
              message: isServiceKey
                ? `Dify App Service API verified (${latencyMs}ms). Ready for workflow execution.`
                : `Dify Console API verified (${latencyMs}ms, ${appCount} app(s) discovered).`,
            });
          }

          if (response.status === 401 || response.status === 403) {
            return jsonResponse(
              { ok: false, error: 'Dify authentication failed: Invalid Bearer token or insufficient permissions.' },
              401,
            );
          }
          const correlationId = createCorrelationId();
          console.error(`[${correlationId}] dify test-connection: upstream HTTP ${response.status}`);
          return jsonResponse(
            {
              ok: false,
              error: 'The upstream service returned an error. Please try again.',
              correlationId,
            },
            response.status,
          );
        } catch (err) {
          if (err instanceof Error && err.name === 'TimeoutError') {
            return jsonResponse({ ok: false, error: 'Dify connection timed out after 12s.' }, 504);
          }
          const correlationId = createCorrelationId();
          logServerError(correlationId, 'dify test-connection', err);
          return jsonResponse(
            {
              ok: false,
              latencyMs: Math.round(performance.now() - startTime),
              error: 'Could not reach the Dify instance. Please check the URL and try again.',
              correlationId,
            },
            502,
          );
        }
      },
    },
  },
});
