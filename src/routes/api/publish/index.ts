import { createFileRoute } from '@tanstack/react-router';
import { scanContent, type Finding } from '@/server/secretScanner';
import { adminDb, verifyFirebaseBearerToken } from '@/server/firebaseAdmin.server';
import { isRateLimited, jsonResponse } from '@/server/http.server';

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
          if (headCommitDoc) {
            const commitData = (headCommitDoc.data() || {}) as DocData;
            const fileIndex = obj(commitData.fileIndex ?? commitData.tree);
            for (const [fPath, metaRaw] of Object.entries(fileIndex)) {
              const meta = obj(metaRaw);
              filesToScan.push({
                path: str(meta.path) || fPath,
                content:
                  typeof meta.content === 'string'
                    ? meta.content
                    : (blobsBySha.get(str(meta.sha)) ?? ''),
              });
            }
          } else if (wsData.files && typeof wsData.files === 'object') {
            for (const [fPath, fileRaw] of Object.entries(obj(wsData.files))) {
              const fileObj = obj(fileRaw);
              filesToScan.push({
                path: str(fileObj.path) || fPath,
                content: str(fileObj.content),
              });
            }
          } else if (blobsSnap.size > 0) {
            blobsSnap.forEach((bDoc) => {
              const bData = (bDoc.data() || {}) as DocData;
              filesToScan.push({ path: `blobs/${bDoc.id}`, content: str(bData.content) });
            });
          }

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
          await wsRef.update({
            visibility: requestedVisibility,
            isPublic: requestedVisibility === 'public',
            publishedAt: now,
            publishedBy: caller.uid,
            updatedAt: now,
          });

          return jsonResponse({
            ok: true,
            workspaceId,
            visibility: requestedVisibility,
            isPublic: requestedVisibility === 'public',
            findings,
          });
        } catch (err) {
          return jsonResponse(
            {
              ok: false,
              error: `Publish verification failed: ${err instanceof Error ? err.message : 'Internal server error'}`,
            },
            500,
          );
        }
      },
    },
  },
});
