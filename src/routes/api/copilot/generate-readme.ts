import { createFileRoute } from '@tanstack/react-router';
import {
  classifyGeminiError,
  createGeminiClient,
  generateContentWithSmartFallback,
  isAiRateLimited,
  resolveGeminiApiKey,
} from '@/server/gemini.server';
import { jsonResponse } from '@/server/http.server';
import { verifyFirebaseBearerToken } from '@/server/firebaseAdmin.server';

type FileSummary = { path: string; type?: string; preview?: string };

export const Route = createFileRoute('/api/copilot/generate-readme')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const caller = await verifyFirebaseBearerToken(request);
        if (!caller) {
          return jsonResponse(
            { ok: false, error: 'Sign in to use this AI feature.' },
            401,
          );
        }
        if (isAiRateLimited(request, caller.uid)) {
          return jsonResponse(
            {
              ok: false,
              errorCode: 'DAILY_LIMIT_REACHED',
              error: 'Too many AI requests in a short window. Please wait a minute and try again.',
            },
            429,
          );
        }

        const body: Record<string, unknown> = await request.json().catch(() => ({}));
        const activeKey = resolveGeminiApiKey();
        if (!activeKey) {
          return jsonResponse(
            {
              ok: false,
              errorCode: 'AI_UNAVAILABLE',
              error: 'Built-in AI is temporarily unavailable. Please try again in a few minutes.',
            },
            503,
          );
        }

        try {
          const ai = createGeminiClient(activeKey);
          const filesSummary = Array.isArray(body.filesSummary) ? (body.filesSummary as FileSummary[]) : [];
          const filesText =
            filesSummary.length > 0
              ? filesSummary
                  .slice(0, 12)
                  .map((f) => `- ${f.path} (${f.type}):\n${String(f.preview || '').slice(0, 700)}`)
                  .join('\n\n')
              : 'No repository files supplied.';

          const prompt = `Generate a clean, production-grade Markdown README.md for the AI automation repository "${String(body.repoName || 'Arvify Repository')}".
Description: ${String(body.description || 'AI automation repository')}

Repository Contents:
${filesText}

Include these sections cleanly in Markdown:
- Title and concise summary
- Architecture & File Inventory (referencing the actual files above)
- Platform Compatibility (n8n / Dify / Make / Agents detected)
- Setup & Vault Credentials (list required environment variables/tokens safely as placeholders like {{VAULT_SECRET_TOKEN}} without inventing real secrets)
- Operational Runbook

Return ONLY raw Markdown suitable to commit directly to README.md.`;

          const genResult = await generateContentWithSmartFallback(ai, {
            requestedModel: 'auto',
            contents: prompt,
          });

          return jsonResponse({
            ok: true,
            markdown: (genResult.response.text || '').trim(),
            model: genResult.usedModel,
            fallbackUsed: genResult.fallbackUsed,
            fallbackNote: genResult.fallbackNote,
          });
        } catch (err) {
          const classified = classifyGeminiError(err);
          return jsonResponse(
            { ok: false, errorCode: classified.errorCode, error: classified.error },
            classified.httpStatus,
          );
        }
      },
    },
  },
});
