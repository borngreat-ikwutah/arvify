import { createFileRoute } from '@tanstack/react-router';
import { adminDb, verifyFirebaseBearerToken } from '@/server/firebaseAdmin.server';
import { jsonResponse } from '@/server/http.server';

function httpError(statusCode: number, message: string): Error & { statusCode: number } {
  return Object.assign(new Error(message), { statusCode });
}

export const Route = createFileRoute('/api/invites/accept')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const caller = await verifyFirebaseBearerToken(request);
        if (!caller) {
          return jsonResponse(
            { ok: false, error: 'Valid Firebase ID token (Authorization: Bearer) is required.' },
            401,
          );
        }
        if (!caller.email || !caller.emailVerified) {
          return jsonResponse(
            { ok: false, error: 'A verified Firebase Auth email is required to accept workspace invitations.' },
            403,
          );
        }

        const body: Record<string, unknown> = await request.json().catch(() => ({}));
        const workspaceId = typeof body.workspaceId === 'string' ? body.workspaceId.trim() : '';
        const inviteId = typeof body.inviteId === 'string' ? body.inviteId.trim() : '';
        if (!workspaceId || !inviteId) {
          return jsonResponse({ ok: false, error: 'workspaceId and inviteId are required.' }, 400);
        }

        try {
          const wsRef = adminDb.collection('workspaces').doc(workspaceId);
          const invRef = wsRef.collection('invites').doc(inviteId);
          const memRef = wsRef.collection('members').doc(caller.uid);

          const memberRecord = await adminDb.runTransaction(async (tx) => {
            const [wsSnap, invSnap, memSnap] = await Promise.all([
              tx.get(wsRef),
              tx.get(invRef),
              tx.get(memRef),
            ]);

            if (!wsSnap.exists) throw httpError(404, 'Workspace not found.');
            if (!invSnap.exists) throw httpError(404, 'Invitation not found.');

            const wsData = wsSnap.data() as Record<string, unknown>;
            const invData = invSnap.data() as Record<string, unknown>;

            if (wsData.ownerId === caller.uid) {
              throw httpError(400, 'Workspace owner cannot accept a collaborator invite for their own repository.');
            }
            if (invData.status !== 'pending') {
              throw httpError(409, `Invitation is already ${String(invData.status)}.`);
            }
            if (String(invData.email || '').trim().toLowerCase() !== caller.email) {
              throw httpError(403, 'This invitation belongs to a different email address.');
            }
            const expiresAtMs = invData.expiresAt ? new Date(String(invData.expiresAt)).getTime() : 0;
            if (!expiresAtMs || Number.isNaN(expiresAtMs) || expiresAtMs <= Date.now()) {
              throw httpError(410, 'Invitation has expired.');
            }
            if (!['maintainer', 'write', 'read'].includes(String(invData.role))) {
              throw httpError(400, 'Invitation has an invalid role.');
            }
            if (memSnap.exists && memSnap.data()?.role === 'owner') {
              throw httpError(400, 'Cannot overwrite owner membership.');
            }

            const now = new Date().toISOString();
            const record = {
              uid: caller.uid,
              role: invData.role as 'maintainer' | 'write' | 'read',
              addedBy: String(invData.invitedBy || wsData.ownerId),
              addedAt: now,
              displayName: String(body.displayName || caller.name || caller.email || caller.uid).slice(0, 128),
              email: caller.email!.slice(0, 255),
              inviteId,
            };

            tx.set(memRef, record);
            tx.update(invRef, { status: 'accepted', acceptedBy: caller.uid, acceptedAt: now });
            return record;
          });

          return jsonResponse({ ok: true, member: memberRecord });
        } catch (err) {
          const statusCode =
            err instanceof Error && 'statusCode' in err && typeof err.statusCode === 'number'
              ? err.statusCode
              : 500;
          return jsonResponse(
            { ok: false, error: err instanceof Error ? err.message : 'Failed to accept invitation.' },
            statusCode,
          );
        }
      },
    },
  },
});
