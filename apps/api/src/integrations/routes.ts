import { Hono } from 'hono';
import { getCaller } from '../auth';
import {
  createCorrelationId,
  isBlockedUrl,
  isPlaceholderServerKey,
  isRateLimited,
  jsonResponse,
  logServerError,
} from '../shared/http';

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

type DifyApp = { id: string; name?: string; mode?: string; description?: string };

export function createIntegrationsRoutes() {
  const app = new Hono();
  app.get('/status', async () => {
    const geminiConnected = !isPlaceholderServerKey(process.env.GEMINI_API_KEY);
    return jsonResponse({
      ok: true,
      platforms: {
        n8n: {
          status: 'configured',
          label: 'n8n Automation Cluster',
          notes:
            'Primary execution & workflow JSON sync bridge. Requires instance URL and X-N8N-API-KEY.',
        },
        dify: {
          status: 'configured',
          label: 'Dify AI Platform',
          notes: 'Bidirectional DSL (.yml) sync via Console API and workflow execution via Service API (/v1).',
        },
        make: {
          status: 'available',
          label: 'Make (Integromat)',
          notes: 'Blueprint JSON import supported; live Make API token optional.',
        },
        zapier: {
          status: 'available',
          label: 'Zapier Webhook & Template Bridge',
          notes:
            'Webhook trigger & documentation template metadata (Zapier lacks public Zap JSON export APIs).',
        },
        gemini: {
          status: geminiConnected ? 'connected' : 'available',
          label: 'Google Gemini AI Engine',
          notes: geminiConnected
            ? 'Built-in Arvify AI active (Gemini 3.1 Flash-Lite with Gemini 4 Hydrogen fallback)'
            : 'Built-in AI service unavailable',
        },
      },
    });
  });
  app.post('/n8n/test-connection', async (c) => {
    const request = c.req.raw;
    const caller = await getCaller(request);
    if (!caller) {
      return jsonResponse({ ok: false, error: 'Sign in to use integrations.' }, 401);
    }
    if (isRateLimited(caller.uid)) {
      return jsonResponse({ ok: false, error: 'Too many requests. Please wait a moment and try again.' }, 429);
    }
    const body: Record<string, unknown> = (await request.json().catch(() => ({}))) as Record<string, unknown>;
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
      const correlationId = createCorrelationId();
      console.error(`[${correlationId}] n8n test-connection: upstream HTTP ${response.status}`);
      return jsonResponse(
        {
          ok: false,
          error: 'The upstream service returned an error. Please try again.',
          correlationId,
        },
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
      const correlationId = createCorrelationId();
      logServerError(correlationId, 'n8n test-connection', err);
      return jsonResponse(
        {
          ok: false,
          latencyMs,
          error: 'Could not reach the n8n instance. Please check the URL and try again.',
          correlationId,
        },
        502,
      );
    }
  });
  app.post('/n8n/fetch-workflows', async (c) => {
    const request = c.req.raw;
    const caller = await getCaller(request);
    if (!caller) {
      return jsonResponse({ ok: false, error: 'Sign in to use integrations.' }, 401);
    }
    if (isRateLimited(caller.uid)) {
      return jsonResponse({ ok: false, error: 'Too many requests. Please wait a moment and try again.' }, 429);
    }
    const body: Record<string, unknown> = (await request.json().catch(() => ({}))) as Record<string, unknown>;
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

      const raw = (await response.json().catch(() => ({}))) as { data?: RawWorkflow[] };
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
  });
  app.post('/n8n/deploy-workflow', async (c) => {
    const request = c.req.raw;
    const caller = await getCaller(request);
    if (!caller) {
      return jsonResponse({ ok: false, error: 'Sign in to use integrations.' }, 401);
    }
    if (isRateLimited(caller.uid)) {
      return jsonResponse({ ok: false, error: 'Too many requests. Please wait a moment and try again.' }, 429);
    }
    const body: Record<string, unknown> = (await request.json().catch(() => ({}))) as Record<string, unknown>;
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
  });
  app.post('/n8n/execute-workflow', async (c) => {
    const request = c.req.raw;
    const caller = await getCaller(request);
    if (!caller) {
      return jsonResponse({ ok: false, error: 'Sign in to use integrations.' }, 401);
    }
    if (isRateLimited(caller.uid)) {
      return jsonResponse({ ok: false, error: 'Too many requests. Please wait a moment and try again.' }, 429);
    }
    const body: Record<string, unknown> = (await request.json().catch(() => ({}))) as Record<string, unknown>;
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
  });
  app.post('/dify/test-connection', async (c) => {
    const request = c.req.raw;
    const caller = await getCaller(request);
    if (!caller) {
      return jsonResponse({ ok: false, error: 'Sign in to use integrations.' }, 401);
    }
    if (isRateLimited(caller.uid)) {
      return jsonResponse({ ok: false, error: 'Too many requests. Please wait a moment and try again.' }, 429);
    }
    const body: Record<string, unknown> = (await request.json().catch(() => ({}))) as Record<string, unknown>;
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
  });
  app.post('/dify/fetch-apps', async (c) => {
    const request = c.req.raw;
    const caller = await getCaller(request);
    if (!caller) {
      return jsonResponse({ ok: false, error: 'Sign in to use integrations.' }, 401);
    }
    if (isRateLimited(caller.uid)) {
      return jsonResponse({ ok: false, error: 'Too many requests. Please wait a moment and try again.' }, 429);
    }
    const body: Record<string, unknown> = (await request.json().catch(() => ({}))) as Record<string, unknown>;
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
  });
  app.post('/dify/import-dsl', async (c) => {
    const request = c.req.raw;
    const caller = await getCaller(request);
    if (!caller) {
      return jsonResponse({ ok: false, error: 'Sign in to use integrations.' }, 401);
    }
    if (isRateLimited(caller.uid)) {
      return jsonResponse({ ok: false, error: 'Too many requests. Please wait a moment and try again.' }, 429);
    }
    const body: Record<string, unknown> = (await request.json().catch(() => ({}))) as Record<string, unknown>;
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
  });
  app.post('/dify/run-workflow', async (c) => {
    const request = c.req.raw;
    const caller = await getCaller(request);
    if (!caller) {
      return jsonResponse({ ok: false, error: 'Sign in to use integrations.' }, 401);
    }
    if (isRateLimited(caller.uid)) {
      return jsonResponse({ ok: false, error: 'Too many requests. Please wait a moment and try again.' }, 429);
    }
    const body: Record<string, unknown> = (await request.json().catch(() => ({}))) as Record<string, unknown>;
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
  });
  return app;
}
