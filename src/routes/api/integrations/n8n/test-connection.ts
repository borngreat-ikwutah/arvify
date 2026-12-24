import { createFileRoute } from '@tanstack/react-router';
import { verifyFirebaseBearerToken } from '@/server/firebaseAdmin.server';
import { isBlockedUrl, isRateLimited, jsonResponse } from '@/server/http.server';

export const Route = createFileRoute('/api/integrations/n8n/test-connection')({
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
          return jsonResponse({ ok: false, error: 'instanceUrl and apiKey are required.' }, 400);
        }
        const check = isBlockedUrl(instanceUrl);
        if (check.blocked) {
          return jsonResponse({ ok: false, error: check.reason }, 400);
        }

        const cleanUrl = instanceUrl.replace(/\/+$/, '');
        const startTime = performance.now();
        try {
          const response = await fetch(`${cleanUrl}/api/v1/workflows?limit=5`, {
            redirect: 'error',
            method: 'GET',
            headers: { 'X-N8N-API-KEY': apiKey, Accept: 'application/json' },
            signal: AbortSignal.timeout(12_000),
          });
          const latencyMs = Math.round(performance.now() - startTime);

          if (response.ok) {
            const data: unknown = await response.json().catch(() => ({}));
            const list = (data as { data?: unknown[] }).data;
            return jsonResponse({
              ok: true,
              status: 'connected',
              latencyMs,
              workflowCount: Array.isArray(list) ? list.length : 0,
              version: response.headers.get('x-n8n-version') || '1.x',
            });
          }
          if (response.status === 401 || response.status === 403) {
            return jsonResponse(
              { ok: false, error: 'Authentication failed: Invalid n8n API Key.' },
              401,
            );
          }
          return jsonResponse(
            { ok: false, error: `n8n returned HTTP ${response.status}: ${response.statusText}` },
            response.status,
          );
        } catch (err) {
          const latencyMs = Math.round(performance.now() - startTime);
          if (err instanceof Error && err.name === 'TimeoutError') {
            return jsonResponse(
              { ok: false, error: 'Connection timed out after 12s. Check instance URL and network firewall.' },
              504,
            );
          }
          return jsonResponse(
            {
              ok: false,
              latencyMs,
              error: `Could not reach n8n instance: ${err instanceof Error ? err.message : 'Network error'}`,
            },
            502,
          );
        }
      },
    },
  },
});
