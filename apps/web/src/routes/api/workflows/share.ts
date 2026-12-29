import { createFileRoute } from '@tanstack/react-router';
import { redactContent, scanContent } from '@/server/secretScanner';
import {
  adminDb,
  stripUndefinedDeepServer,
  verifyFirebaseBearerToken,
} from '@/server/firebaseAdmin.server';
import { createCorrelationId, isRateLimited, jsonResponse, logServerError } from '@/server/http.server';

type DocData = Record<string, unknown>;

function str(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

export const Route = createFileRoute('/api/workflows/share')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const caller = await verifyFirebaseBearerToken(request);
        if (!caller) {
          return jsonResponse(
            { ok: false, error: 'Please sign in to share this workflow online.' },
            401,
          );
        }
        if (isRateLimited(caller.uid)) {
          return jsonResponse(
            { ok: false, error: 'Too many requests. Please wait a moment and try again.' },
            429,
          );
        }

        const body: DocData = await request.json().catch(() => ({}));
        const incomingWf = body.workflow as DocData | undefined;
        if (!incomingWf || typeof incomingWf.id !== 'string' || typeof incomingWf.name !== 'string') {
          return jsonResponse(
            { ok: false, error: 'Valid workflow object (id and name) is required.' },
            400,
          );
        }

        const visibility =
          body.visibility === 'public' || body.visibility === 'unlisted'
            ? body.visibility
            : 'private';
        const autoRedact = Boolean(body.autoRedact);

        try {
          const wfRef = adminDb.collection('workflows').doc(incomingWf.id);
          const existingSnap = await wfRef.get();
          const existingData = (existingSnap.exists ? existingSnap.data() : null) as DocData | null;
          // The stored workspace is authoritative; the client value only applies
          // when this call creates a new workflow doc.
          const targetWsId = str(existingData?.workspaceId || incomingWf.workspaceId).trim();

          let isAuthorized = !existingData || existingData.ownerId === caller.uid;
          if (!isAuthorized && targetWsId && targetWsId !== 'default') {
            const wsRef = adminDb.collection('workspaces').doc(targetWsId);
            const [wsSnap, memSnap] = await Promise.all([
              wsRef.get(),
              wsRef.collection('members').doc(caller.uid).get(),
            ]);
            const role = memSnap.exists ? memSnap.data()?.role : undefined;
            if (wsSnap.exists && wsSnap.data()?.ownerId === caller.uid) {
              isAuthorized = true;
            } else if (role === 'owner' || role === 'maintainer') {
              // Sharing changes match publish: write-role members cannot
              // change visibility on workflows they do not own.
              isAuthorized = true;
            }
          }
          if (!isAuthorized) {
            return jsonResponse(
              { ok: false, error: 'You do not have permission to change sharing settings for this workflow.' },
              403,
            );
          }

          let candidateWorkflow: DocData = { ...incomingWf };
          let serialized = JSON.stringify(candidateWorkflow, null, 2);
          let findings = scanContent(serialized, 'workflow.json');

          if (visibility !== 'private' && findings.some((f) => f.severity === 'high')) {
            if (autoRedact) {
              const redacted = redactContent(serialized);
              try {
                candidateWorkflow = JSON.parse(redacted.content) as DocData;
              } catch {
                // Keep original if parse unexpectedly failed.
              }
              serialized = JSON.stringify(candidateWorkflow, null, 2);
              findings = scanContent(serialized, 'workflow.json');
            }
            if (findings.some((f) => f.severity === 'high')) {
              return jsonResponse(
                {
                  ok: false,
                  error:
                    'Sharing blocked: high-severity secret keys or private addresses were found. Remove them or use Auto-Redact before sharing.',
                  findings,
                },
                422,
              );
            }
          }

          const now = new Date().toISOString();
          // Re-read and re-verify authorization inside the transaction so a
          // member revoked during the scan above cannot still publish (TOCTOU).
          const txResult = await adminDb
            .runTransaction(async (tx) => {
              const freshSnap = await tx.get(wfRef);
              const freshData = freshSnap.exists ? (freshSnap.data() as DocData) : null;

              let canShare = !freshData || freshData.ownerId === caller.uid;
              if (!canShare && targetWsId && targetWsId !== 'default') {
                const wsRef = adminDb.collection('workspaces').doc(targetWsId);
                const wsSnap = await tx.get(wsRef);
                if (wsSnap.exists && wsSnap.data()?.ownerId === caller.uid) {
                  canShare = true;
                } else {
                  const memSnap = await tx.get(wsRef.collection('members').doc(caller.uid));
                  const role = memSnap.exists ? memSnap.data()?.role : undefined;
                  canShare = role === 'owner' || role === 'maintainer';
                }
              }
              if (!canShare) throw new Error('FORBIDDEN');

              const payload = stripUndefinedDeepServer({
                ...candidateWorkflow,
                id: incomingWf.id,
                name: incomingWf.name,
                ownerId: freshData?.ownerId || caller.uid,
                ownerName: str(incomingWf.ownerName) || str(freshData?.ownerName) || caller.name || 'Arvify Builder',
                visibility,
                isPublic: visibility === 'public',
                updatedAt: now,
              });
              tx.set(wfRef, payload);
              return { payload };
            })
            .catch((err: unknown) => {
              if (err instanceof Error && err.message === 'FORBIDDEN') return null;
              throw err;
            });
          if (!txResult) {
            return jsonResponse(
              { ok: false, error: 'You do not have permission to change sharing settings for this workflow.' },
              403,
            );
          }
          const payload = txResult.payload;

          if (targetWsId && targetWsId !== 'default') {
            try {
              const wsExists = await adminDb.collection('workspaces').doc(targetWsId).get();
              if (wsExists.exists) {
                await adminDb
                  .collection('workspaces')
                  .doc(targetWsId)
                  .collection('workflows')
                  .doc(incomingWf.id)
                  .set(payload);
              }
            } catch (mirrorErr) {
              console.warn('Non-blocking workspace workflow share mirror notice:', mirrorErr);
            }
          }

          return jsonResponse({ ok: true, workflow: payload, visibility, findings });
        } catch (err) {
          const correlationId = createCorrelationId();
          logServerError(correlationId, 'workflows/share', err);
          return jsonResponse(
            {
              ok: false,
              error: 'Could not update sharing settings. Please try again.',
              correlationId,
            },
            500,
          );
        }
      },
    },
  },
});
