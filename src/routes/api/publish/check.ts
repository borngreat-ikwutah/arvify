import { createFileRoute } from '@tanstack/react-router';
import { scanContent, type Finding } from '@/server/secretScanner';
import { verifyFirebaseBearerToken } from '@/server/firebaseAdmin.server';
import { isRateLimited, jsonResponse } from '@/server/http.server';

interface PublishCheckFile {
  path: string;
  content: string;
}

export const Route = createFileRoute('/api/publish/check')({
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

        const text = await request.text();
        if (Buffer.byteLength(text, 'utf8') > 1024 * 1024) {
          return jsonResponse(
            { ok: false, error: 'Request payload exceeds 1 MB limit.' },
            413,
          );
        }

        let files: unknown;
        try {
          files = (JSON.parse(text) as { files?: unknown }).files;
        } catch {
          files = undefined;
        }
        if (!Array.isArray(files)) {
          return jsonResponse(
            { ok: false, error: 'files array ([{ path, content }]) is required.' },
            400,
          );
        }
        if (files.length > 200) {
          return jsonResponse(
            { ok: false, error: 'Maximum 200 files allowed per check.' },
            400,
          );
        }

        const findings: Finding[] = [];
        for (const entry of files as Array<Partial<PublishCheckFile>>) {
          if (!entry || typeof entry.path !== 'string' || typeof entry.content !== 'string') {
            return jsonResponse(
              { ok: false, error: 'Each file entry must include string path and content.' },
              400,
            );
          }
          findings.push(...scanContent(entry.content, entry.path));
        }

        return jsonResponse({ ok: !findings.some((f) => f.severity === 'high'), findings });
      },
    },
  },
});
