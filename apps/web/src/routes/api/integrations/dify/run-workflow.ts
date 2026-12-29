import { createFileRoute } from '@tanstack/react-router';
import { verifyFirebaseBearerToken } from '@/server/firebaseAdmin.server';
import {
  createCorrelationId,
  isBlockedUrl,
  isRateLimited,
  jsonResponse,
  logServerError,
} from '@/server/http.server';

export const Route = createFileRoute('/api/integrations/dify/run-workflow')({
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
            { ok: false, error: 'instanceUrl and Dify App Service API key are required.' },
            400,
          );
        }
        const check = isBlockedUrl(instanceUrl);
        if (check.blocked) return jsonResponse({ ok: false, error: check.reason }, 400);

        const cleanUrl = instanceUrl.replace(/\/+$/, '').replace(/\/v1$/, '');
        const startTime = performance.now();
        try {
          const response = await fetch(`${cleanUrl}/v1/workflows/run`, {
            redirect: 'error',
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey.trim()}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              inputs: body.inputs || {},
              response_mode: 'blocking',
              user: typeof body.user === 'string' ? body.user : 'devmatrix-runner',
            }),
            signal: AbortSignal.timeout(30_000),
          });
          const latencyMs = Math.round(performance.now() - startTime);

          if (response.ok) {
            const data = (await response.json().catch(() => ({}))) as {
              workflow_run_id?: string;
              task_id?: string;
              data?: unknown;
            };
            return jsonResponse({
              ok: true,
              status: 'success',
              executionId: data.workflow_run_id || data.task_id || `dify_${Date.now()}`,
              latencyMs,
              data: data.data || data,
            });
          }

          const correlationId = createCorrelationId();
          console.error(`[${correlationId}] dify run-workflow: upstream HTTP ${response.status}`);
          return jsonResponse(
            {
              ok: false,
              status: 'error',
              latencyMs,
              error: 'The upstream service returned an error. Please try again.',
              correlationId,
            },
            response.status,
          );
        } catch (err) {
          const correlationId = createCorrelationId();
          logServerError(correlationId, 'dify run-workflow', err);
          return jsonResponse(
            {
              ok: false,
              status: 'error',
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
