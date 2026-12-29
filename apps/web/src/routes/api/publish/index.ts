import { createFileRoute } from '@tanstack/react-router';
import { scanContent, type Finding } from '@/server/secretScanner';
import { adminDb, verifyFirebaseBearerToken } from '@/server/firebaseAdmin.server';
import { createCorrelationId, isRateLimited, jsonResponse, logServerError } from '@/server/http.server';

type DocData = Record<string, unknown>;

function str(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

function obj(v: unknown): DocData {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as DocData) : {};
}

export const Route = createFileRoute('/api/publish/')({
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
        if (isRateLimited(caller.uid)) {
          return jsonResponse(
            { ok: false, error: 'Rate limit exceeded: max 10 requests per minute.' },
            429,
          );
        }

        const body: DocData = await request.json().catch(() => ({}));
        const workspaceId = str(body.workspaceId).trim();
        const requestedVisibility = body.visibility === 'unlisted' ? 'unlisted' : 'public';
        const requestedBranch = str(body.branch).trim();
        if (!workspaceId) {
          return jsonResponse({ ok: false, error: 'workspaceId is required.' }, 400);
        }

        try {
          const wsRef = adminDb.collection('workspaces').doc(workspaceId);
          const wsSnap = await wsRef.get();
          if (!wsSnap.exists) {
            return jsonResponse({ ok: false, error: 'Workspace not found.' }, 404);
          }
          const wsData = (wsSnap.data() || {}) as DocData;

          let isAuthorized = wsData.ownerId === caller.uid;
          if (!isAuthorized) {
            const memberSnap = await wsRef.collection('members').doc(caller.uid).get();
            const role = memberSnap.exists ? memberSnap.data()?.role : undefined;
            if (role === 'owner' || role === 'maintainer') isAuthorized = true;
          }
          if (!isAuthorized) {
            return jsonResponse(
              { ok: false, error: 'Only workspace owners or maintainers may publish this repository.' },
              403,
            );
          }

          const [blobsSnap, commitsSnap, branchesSnap] = await Promise.all([
            wsRef.collection('blobs').get(),
            wsRef.collection('commits').orderBy('timestamp', 'desc').limit(20).get(),
            wsRef.collection('branches').get(),
          ]);

          const blobsBySha = new Map<string, string>();
          blobsSnap.forEach((bDoc) => {
            const bData = (bDoc.data() || {}) as DocData;
            blobsBySha.set(str(bData.sha) || bDoc.id, str(bData.content));
          });

          const targetBranch =
            requestedBranch || str(wsData.currentBranch) || str(wsData.defaultBranch) || 'main';
          const branchDoc = branchesSnap.docs.find((d) => d.data()?.name === targetBranch);
          const targetHeadCommitId = str(branchDoc?.data()?.headCommitId) || str(wsData.currentHeadCommit);

          const headCommitDoc =
            (targetHeadCommitId
              ? commitsSnap.docs.find(
                  (c) => c.id === targetHeadCommitId || c.data()?.id === targetHeadCommitId,
                )
              : undefined) || commitsSnap.docs[0];

          const filesToScan: Array<{ path: string; content: string }> = [];
          const coveredPaths = new Set<string>();
          const coveredShas = new Set<string>();
          const addFile = (path: string, content: string) => {
            coveredPaths.add(path);
            filesToScan.push({ path, content });
          };

          if (headCommitDoc) {
            const commitData = (headCommitDoc.data() || {}) as DocData;
            const fileIndex = obj(commitData.fileIndex ?? commitData.tree);
            for (const [fPath, metaRaw] of Object.entries(fileIndex)) {
              const meta = obj(metaRaw);
              const sha = str(meta.sha);
              if (sha) coveredShas.add(sha);
              addFile(
                str(meta.path) || fPath,
                typeof meta.content === 'string' ? meta.content : (blobsBySha.get(sha) ?? ''),
              );
            }
          }

          // The live working tree and every blob stay readable once the
          // workspace is public, so scan all of them — not just head-commit files.
          if (wsData.files && typeof wsData.files === 'object') {
            for (const [fPath, fileRaw] of Object.entries(obj(wsData.files))) {
              const fileObj = obj(fileRaw);
              const path = str(fileObj.path) || fPath;
              if (!coveredPaths.has(path)) addFile(path, str(fileObj.content));
            }
          }
          blobsSnap.forEach((bDoc) => {
            const bData = (bDoc.data() || {}) as DocData;
            const sha = str(bData.sha) || bDoc.id;
            if (!coveredShas.has(sha)) addFile(`blobs/${bDoc.id}`, str(bData.content));
          });

          if (
            typeof wsData.readme === 'string' &&
            wsData.readme.trim() &&
            !filesToScan.some((f) => f.path === 'README.md')
          ) {
            filesToScan.push({ path: 'README.md', content: wsData.readme });
          }

          const findings: Finding[] = [];
          for (const f of filesToScan) findings.push(...scanContent(f.content, f.path));

          if (findings.some((f) => f.severity === 'high')) {
            return jsonResponse(
              { ok: false, error: 'Publishing blocked: high-severity secrets detected.', findings },
              422,
            );
          }

          const now = new Date().toISOString();
          // Re-verify existence and role inside the transaction so a member
          // revoked between the check above and the write cannot publish (TOCTOU).
          const txOutcome = await adminDb
            .runTransaction(async (tx) => {
              const freshSnap = await tx.get(wsRef);
              if (!freshSnap.exists) throw new Error('Workspace not found.');
              const freshData = (freshSnap.data() || {}) as DocData;
              let canPublish = freshData.ownerId === caller.uid;
              if (!canPublish) {
                const memSnap = await tx.get(wsRef.collection('members').doc(caller.uid));
                const role = memSnap.exists ? memSnap.data()?.role : undefined;
                canPublish = role === 'owner' || role === 'maintainer';
              }
              if (!canPublish) throw new Error('FORBIDDEN');
              tx.update(wsRef, {
                visibility: requestedVisibility,
                isPublic: requestedVisibility === 'public',
                publishedAt: now,
                publishedBy: caller.uid,
                updatedAt: now,
              });
              return 'published' as const;
            })
            .catch((err: unknown) => {
              if (err instanceof Error && err.message === 'FORBIDDEN') return 'forbidden' as const;
              throw err;
            });
          if (txOutcome === 'forbidden') {
            return jsonResponse(
              { ok: false, error: 'Only workspace owners or maintainers may publish this repository.' },
              403,
            );
          }

          return jsonResponse({
            ok: true,
            workspaceId,
            visibility: requestedVisibility,
            isPublic: requestedVisibility === 'public',
            findings,
          });
        } catch (err) {
          const correlationId = createCorrelationId();
          logServerError(correlationId, 'publish/index', err);
          return jsonResponse(
            {
              ok: false,
              error: 'Publish verification failed. Please try again.',
              correlationId,
            },
            500,
          );
        }
      },
    },
  },
});
