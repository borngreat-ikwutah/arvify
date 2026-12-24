import { createFileRoute } from '@tanstack/react-router';
import { verifyFirebaseBearerToken } from '@/server/firebaseAdmin.server';
import {
  createCorrelationId,
  isBlockedUrl,
  isRateLimited,
  jsonResponse,
  logServerError,
} from '@/server/http.server';

type DifyApp = { id: string; name?: string; mode?: string; description?: string };

export const Route = createFileRoute('/api/integrations/dify/fetch-apps')({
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
            { ok: false, error: 'instanceUrl and Dify Console token are required.' },
            400,
          );
        }
        const check = isBlockedUrl(instanceUrl);
        if (check.blocked) return jsonResponse({ ok: false, error: check.reason }, 400);

        const cleanUrl = instanceUrl.replace(/\/+$/, '').replace(/\/console\/api$/, '');
        const authHeaders = {
          Authorization: `Bearer ${apiKey.trim()}`,
          Accept: 'application/json',
        };

        try {
          const listRes = await fetch(`${cleanUrl}/console/api/apps?page=1&limit=20`, {
            redirect: 'error',
            method: 'GET',
            headers: authHeaders,
            signal: AbortSignal.timeout(15_000),
          });
          if (!listRes.ok) {
            const correlationId = createCorrelationId();
            console.error(`[${correlationId}] dify fetch-apps: upstream HTTP ${listRes.status}`);
            return jsonResponse(
              {
                ok: false,
                error: 'The upstream service returned an error. Please try again.',
                correlationId,
              },
              listRes.status,
            );
          }

          const listData = (await listRes.json().catch(() => ({}))) as { data?: DifyApp[] };
          const rawApps = Array.isArray(listData.data) ? listData.data.slice(0, 10) : [];

          const enrichedApps = await Promise.all(
            rawApps.map(async (appItem) => {
              let dslYaml = '';
              try {
                const exportRes = await fetch(`${cleanUrl}/console/api/apps/${encodeURIComponent(String(appItem.id))}/export`, {
                  redirect: 'error',
                  method: 'GET',
                  headers: authHeaders,
                });
                if (exportRes.ok) {
                  const exported = (await exportRes.json().catch(() => ({}))) as { data?: string };
                  dslYaml = exported.data || '';
                }
              } catch {
                // Non-blocking export fallback.
              }
              return {
                id: appItem.id,
                name: appItem.name || 'Untitled Dify App',
                mode: appItem.mode || 'workflow',
                description: appItem.description || '',
                dslYaml,
              };
            }),
          );

          return jsonResponse({ ok: true, apps: enrichedApps });
        } catch (err) {
          const correlationId = createCorrelationId();
          logServerError(correlationId, 'dify fetch-apps', err);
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
