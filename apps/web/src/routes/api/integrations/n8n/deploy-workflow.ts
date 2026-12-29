import { createFileRoute } from '@tanstack/react-router';
import { verifyFirebaseBearerToken } from '@/server/firebaseAdmin.server';
import {
  createCorrelationId,
  isBlockedUrl,
  isRateLimited,
  jsonResponse,
  logServerError,
} from '@/server/http.server';

type WorkflowNode = {
  id?: string;
  name?: string;
  type?: string;
  parameters?: Record<string, unknown>;
};

const NODE_TYPE_MAP: Record<string, string> = {
  webhook: 'n8n-nodes-base.webhook',
  ai_agent: 'n8n-nodes-base.httpRequest',
  condition: 'n8n-nodes-base.if',
};

export const Route = createFileRoute('/api/integrations/n8n/deploy-workflow')({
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
        const workflow = body.workflow as
          | { name?: string; nodes?: WorkflowNode[]; connections?: unknown }
          | undefined;

        if (!instanceUrl || !apiKey || !workflow) {
          return jsonResponse(
            { ok: false, error: 'instanceUrl, apiKey, and workflow are required.' },
            400,
          );
        }
        const check = isBlockedUrl(instanceUrl);
        if (check.blocked) return jsonResponse({ ok: false, error: check.reason }, 400);

        const cleanUrl = instanceUrl.replace(/\/+$/, '');
        const startTime = performance.now();
        try {
          const n8nNodes = (workflow.nodes || []).map((node, idx) => ({
            id: node.id || `node_${idx}`,
            name: node.name || `Node ${idx + 1}`,
            type: NODE_TYPE_MAP[node.type || ''] || 'n8n-nodes-base.set',
            typeVersion: 1,
            position: [250 + idx * 260, 300],
            parameters: node.parameters || {},
          }));

          const n8nPayload = {
            name: workflow.name || 'Arvify Automated Workflow',
            nodes: n8nNodes,
            connections: workflow.connections || {},
            settings: { executionOrder: 'v1' },
          };

          const isUpdate = Boolean(body.n8nWorkflowId);
          const targetUrl = isUpdate
            ? `${cleanUrl}/api/v1/workflows/${encodeURIComponent(String(body.n8nWorkflowId))}`
            : `${cleanUrl}/api/v1/workflows`;

          const response = await fetch(targetUrl, {
            redirect: 'error',
            method: isUpdate ? 'PATCH' : 'POST',
            headers: {
              'X-N8N-API-KEY': apiKey,
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify(n8nPayload),
            signal: AbortSignal.timeout(20_000),
          });
          const latencyMs = Math.round(performance.now() - startTime);

          if (response.ok) {
            const result = (await response.json().catch(() => ({}))) as {
              id?: string;
              data?: { id?: string };
            };
            const createdId = result.id || result.data?.id || body.n8nWorkflowId;

            if (body.activate && createdId) {
              try {
                await fetch(`${cleanUrl}/api/v1/workflows/${encodeURIComponent(String(createdId))}/activate`, {
                  redirect: 'error',
                  method: 'POST',
                  headers: { 'X-N8N-API-KEY': apiKey },
                });
              } catch {
                // Activation failure is non-fatal to deployment.
              }
            }

            return jsonResponse({
              ok: true,
              status: 'success',
              n8nWorkflowId: createdId,
              instanceUrl: cleanUrl,
              workflowUrl: `${cleanUrl}/workflow/${encodeURIComponent(String(createdId))}`,
              latencyMs,
              message: isUpdate
                ? `Updated workflow "${workflow.name}" in n8n`
                : `Created workflow "${workflow.name}" in n8n`,
            });
          }

          const correlationId = createCorrelationId();
          console.error(`[${correlationId}] n8n deploy-workflow: upstream HTTP ${response.status}`);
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
          logServerError(correlationId, 'n8n deploy-workflow', err);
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
