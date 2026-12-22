import { createFileRoute } from '@tanstack/react-router';
import { adminDb, verifyFirebaseBearerToken } from '@/server/firebaseAdmin.server';
import { jsonResponse } from '@/server/http.server';

export const Route = createFileRoute('/api/invites/pending')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const caller = await verifyFirebaseBearerToken(request);
        if (!caller) {
          return jsonResponse(
            { ok: false, error: 'Valid Firebase ID token (Authorization: Bearer) is required.' },
            401,
          );
        }
        if (!caller.email || !caller.emailVerified) {
          return jsonResponse({ ok: true, invites: [] });
        }

        try {
          const invSnap = await adminDb
            .collectionGroup('invites')
            .where('email', '==', caller.email)
            .where('status', '==', 'pending')
            .get();

          const nowMs = Date.now();
          const invites: Array<Record<string, unknown>> = [];
          const wsNameCache = new Map<string, string>();

          for (const invDoc of invSnap.docs) {
            const data = invDoc.data() as Record<string, unknown>;
            const expiresAtMs = data.expiresAt ? new Date(String(data.expiresAt)).getTime() : 0;
            if (expiresAtMs && !Number.isNaN(expiresAtMs) && expiresAtMs <= nowMs) continue;

            const workspaceId = invDoc.ref.parent.parent?.id || (data.workspaceId as string | undefined);
            if (!workspaceId) continue;

            let workspaceName = data.workspaceName as string | undefined;
            if (!workspaceName) {
              const cached = wsNameCache.get(workspaceId);
              if (cached) {
                workspaceName = cached;
              } else {
                const wsSnap = await adminDb.collection('workspaces').doc(workspaceId).get();
                workspaceName = wsSnap.exists
                  ? String(wsSnap.data()?.name || workspaceId)
                  : workspaceId;
                wsNameCache.set(workspaceId, workspaceName);
              }
            }

            invites.push({
              id: invDoc.id,
              email: data.email,
              role: data.role,
              invitedBy: data.invitedBy,
              status: data.status,
              createdAt: data.createdAt,
              expiresAt: data.expiresAt || '',
              workspaceId,
              workspaceName,
            });
          }

          return jsonResponse({ ok: true, invites });
        } catch (err) {
          return jsonResponse(
            {
              ok: false,
              error: `Failed to list pending invitations: ${err instanceof Error ? err.message : 'Internal server error'}`,
            },
            500,
          );
        }
      },
    },
  },
});
