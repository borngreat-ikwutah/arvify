import { createFileRoute } from '@tanstack/react-router';
import { redactContent } from '@/server/secretScanner';
import { adminDb } from '@/server/firebaseAdmin.server';
import { createCorrelationId, jsonResponse, logServerError } from '@/server/http.server';

export const Route = createFileRoute('/api/public/workflows/$id')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const workflowId = String(params.id || '').trim();
        if (!workflowId) {
          return jsonResponse({ ok: false, error: 'Workflow ID is required.' }, 400);
        }
        try {
          const snap = await adminDb.collection('workflows').doc(workflowId).get();
          if (!snap.exists) {
            return jsonResponse({ ok: false, error: 'Shared workflow not found.' }, 404);
          }
          const data = snap.data() as Record<string, unknown>;
          const isAccessible =
            data.visibility === 'public' || data.visibility === 'unlisted' || data.isPublic === true;
          if (!isAccessible) {
            return jsonResponse({ ok: false, error: 'This workflow is private.' }, 403);
          }
          const safeWorkflow = JSON.parse(redactContent(JSON.stringify(data)).content) as unknown;
          return jsonResponse({ ok: true, workflow: safeWorkflow });
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          const code = (err as { code?: unknown })?.code;
          if (code === 7 || msg.includes('PERMISSION_DENIED')) {
            return jsonResponse(
              { ok: false, source: 'client_fallback', error: 'Shared workflow not found.' },
              404,
            );
          }
          const correlationId = createCorrelationId();
          logServerError(correlationId, 'public/workflows/$id', err);
          return jsonResponse(
            { ok: false, error: 'Failed to load shared workflow. Please try again.', correlationId },
            500,
          );
        }
      },
    },
  },
});
