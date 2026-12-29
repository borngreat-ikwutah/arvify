import { createFileRoute } from '@tanstack/react-router';
import { verifyFirebaseBearerToken } from '@/server/firebaseAdmin.server';
import {
  createCorrelationId,
  isBlockedUrl,
  isRateLimited,
  jsonResponse,
  logServerError,
} from '@/server/http.server';

export const Route = createFileRoute('/api/integrations/n8n/execute-workflow')({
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
        const workflowId = body.workflowId;

        if (!instanceUrl || !apiKey || !workflowId) {
          return jsonResponse(
            { ok: false, error: 'instanceUrl, apiKey, and workflowId are required.' },
            400,
          );
        }
        const check = isBlockedUrl(instanceUrl);
        if (check.blocked) return jsonResponse({ ok: false, error: check.reason }, 400);

        const cleanUrl = instanceUrl.replace(/\/+$/, '');
        const startTime = performance.now();
        try {
          const response = await fetch(`${cleanUrl}/api/v1/workflows/${encodeURIComponent(String(workflowId))}/run`, {
            redirect: 'error',
            method: 'POST',
            headers: {
              'X-N8N-API-KEY': apiKey,
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify(body.payload ?? {}),
            signal: AbortSignal.timeout(20_000),
          });
          const latencyMs = Math.round(performance.now() - startTime);

          if (response.ok) {
            const result = (await response.json().catch(() => ({}))) as {
              data?: Record<string, unknown>;
            };
            return jsonResponse({
              ok: true,
              status: 'success',
              executionId: result.data?.id || `exec_${Date.now()}`,
              latencyMs,
              data: result.data || result,
            });
          }

          const correlationId = createCorrelationId();
          console.error(`[${correlationId}] n8n execute-workflow: upstream HTTP ${response.status}`);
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
          logServerError(correlationId, 'n8n execute-workflow', err);
          return jsonResponse(
            {
              ok: false,
              status: 'error',
              latencyMs: Math.round(performance.now() - startTime),
              error: 'Could not reach the n8n instance. Please check the URL and try again.',
              correlationId,
            },
            502,
          );
        }
      },
    },
  },
});
