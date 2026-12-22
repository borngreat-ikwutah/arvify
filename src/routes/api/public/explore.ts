import { createFileRoute } from '@tanstack/react-router';
import { redactContent } from '@/server/secretScanner';
import { adminDb } from '@/server/firebaseAdmin.server';
import { jsonResponse } from '@/server/http.server';

type DocData = Record<string, unknown>;

export const Route = createFileRoute('/api/public/explore')({
  server: {
    handlers: {
      GET: async () => {
        try {
          const [wfSnap, wsSnap] = await Promise.all([
            adminDb.collection('workflows').where('visibility', '==', 'public').limit(25).get(),
            adminDb.collection('workspaces').where('visibility', '==', 'public').limit(20).get(),
          ]);

          const workflows = wfSnap.docs.map((d) => {
            return JSON.parse(redactContent(JSON.stringify(d.data())).content) as unknown;
          });
          const workspaces = wsSnap.docs.map((d) => {
            const raw = (d.data() || {}) as DocData;
            const members = Array.isArray(raw.members)
              ? raw.members.map((m) => ({
                  ...(m as DocData),
                  email: '',
                }))
              : [];
            return { ...raw, id: raw.id || d.id, members };
          });

          return jsonResponse({ ok: true, workflows, workspaces });
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          const code = (err as { code?: unknown })?.code;
          if (code === 7 || msg.includes('PERMISSION_DENIED')) {
            return jsonResponse({ ok: true, workflows: [], workspaces: [], source: 'client_fallback' });
          }
          return jsonResponse({ ok: false, error: msg || 'Failed to load community projects.' }, 500);
        }
      },
    },
  },
});
