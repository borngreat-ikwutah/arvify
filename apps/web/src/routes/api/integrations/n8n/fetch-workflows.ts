import { createFileRoute } from '@tanstack/react-router';
import { verifyFirebaseBearerToken } from '@/server/firebaseAdmin.server';
import {
  createCorrelationId,
  isBlockedUrl,
  isRateLimited,
  jsonResponse,
  logServerError,
} from '@/server/http.server';

type RawNode = {
  id?: string;
  name?: string;
  type?: string;
  parameters?: Record<string, unknown>;
};

type RawWorkflow = {
  id: string;
  name?: string;
  active?: boolean;
  createdAt?: string;
  updatedAt?: string;
  tags?: Array<string | { name: string }>;
  nodes?: RawNode[];
  connections?: Record<string, unknown>;
};

function normalizeNodeType(type: string | undefined): string {
  const t = (type || '').toLowerCase();
  if (t.includes('webhook')) return 'webhook';
  if (t.includes('trigger')) return 'trigger';
  if (t.includes('agent') || t.includes('gemini') || t.includes('openai')) return 'ai_agent';
  if (t.includes('if') || t.includes('switch')) return 'condition';
  return 'action';
}

export const Route = createFileRoute('/api/integrations/n8n/fetch-workflows')({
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
          return jsonResponse({ ok: false, error: 'instanceUrl and apiKey required.' }, 400);
        }
        const check = isBlockedUrl(instanceUrl);
        if (check.blocked) {
          return jsonResponse({ ok: false, error: check.reason }, 400);
        }

        const cleanUrl = instanceUrl.replace(/\/+$/, '');
        try {
          const response = await fetch(`${cleanUrl}/api/v1/workflows`, {
            redirect: 'error',
            method: 'GET',
            headers: { 'X-N8N-API-KEY': apiKey, Accept: 'application/json' },
            signal: AbortSignal.timeout(15_000),
          });
          if (!response.ok) {
            const correlationId = createCorrelationId();
            console.error(`[${correlationId}] n8n fetch-workflows: upstream HTTP ${response.status}`);
            return jsonResponse(
              {
                ok: false,
                error: 'The upstream service returned an error. Please try again.',
                correlationId,
              },
              response.status,
            );
          }

          const raw: { data?: RawWorkflow[] } = await response.json().catch(() => ({}));
          const rawList = Array.isArray(raw.data) ? raw.data : [];
          const normalized = rawList.map((wf) => ({
            id: `n8n_${wf.id}`,
            n8nId: wf.id,
            name: wf.name || 'Untitled Workflow',
            active: Boolean(wf.active),
            createdAt: wf.createdAt,
            updatedAt: wf.updatedAt,
            tags: Array.isArray(wf.tags)
              ? wf.tags.map((t) => (typeof t === 'string' ? t : t.name))
              : [],
            nodesCount: Array.isArray(wf.nodes) ? wf.nodes.length : 0,
            nodes: (wf.nodes || []).map((node) => ({
              id: node.id || node.name,
              name: node.name,
              type: normalizeNodeType(node.type),
              parameters: node.parameters || {},
            })),
            connections: wf.connections || {},
          }));

          return jsonResponse({ ok: true, data: normalized });
        } catch (err) {
          const correlationId = createCorrelationId();
          logServerError(correlationId, 'n8n fetch-workflows', err);
          return jsonResponse(
            {
              ok: false,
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
