import { createFileRoute } from '@tanstack/react-router';
import { verifyFirebaseBearerToken } from '@/server/firebaseAdmin.server';
import {
  createCorrelationId,
  isBlockedUrl,
  isRateLimited,
  jsonResponse,
  logServerError,
} from '@/server/http.server';

export const Route = createFileRoute('/api/integrations/dify/import-dsl')({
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
        const yamlContent = typeof body.yamlContent === 'string' ? body.yamlContent : undefined;

        if (!instanceUrl || !apiKey || !yamlContent) {
          return jsonResponse(
            { ok: false, error: 'instanceUrl, apiKey, and yamlContent are required.' },
            400,
          );
        }
        const check = isBlockedUrl(instanceUrl);
        if (check.blocked) return jsonResponse({ ok: false, error: check.reason }, 400);

        const cleanUrl = instanceUrl.replace(/\/+$/, '').replace(/\/console\/api$/, '');
        const headers = {
          Authorization: `Bearer ${apiKey.trim()}`,
          'Content-Type': 'application/json',
        };

        try {
          const importRes = await fetch(`${cleanUrl}/console/api/apps/imports`, {
            redirect: 'error',
            method: 'POST',
            headers,
            body: JSON.stringify({ mode: 'yaml-content', yaml_content: yamlContent }),
          });
          if (!importRes.ok) {
            const correlationId = createCorrelationId();
            console.error(`[${correlationId}] dify import-dsl: upstream HTTP ${importRes.status}`);
            return jsonResponse(
              {
                ok: false,
                error: 'The upstream service returned an error. Please try again.',
                correlationId,
              },
              importRes.status,
            );
          }

          const result = (await importRes.json().catch(() => ({}))) as {
            id?: string;
            app_id?: string;
            status?: string;
          };

          if (result.status === 'pending' && result.id) {
            const confirmRes = await fetch(`${cleanUrl}/console/api/apps/imports/${encodeURIComponent(String(result.id))}/confirm`, {
              redirect: 'error',
              method: 'POST',
              headers,
            });
            if (confirmRes.ok) {
              const confirmed = (await confirmRes.json().catch(() => ({}))) as {
                app_id?: string;
                status?: string;
              };
              return jsonResponse({
                ok: true,
                appId: confirmed.app_id || result.app_id,
                status: confirmed.status,
                result: confirmed,
              });
            }
          }

          return jsonResponse({ ok: true, appId: result.app_id, status: result.status, result });
        } catch (err) {
          const correlationId = createCorrelationId();
          logServerError(correlationId, 'dify import-dsl', err);
          return jsonResponse(
            {
              ok: false,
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
