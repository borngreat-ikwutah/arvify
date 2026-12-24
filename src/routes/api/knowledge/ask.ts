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
import { rankKnowledgeChunks } from '@/server/knowledge.server';

export const Route = createFileRoute('/api/knowledge/ask')({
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
        const question = body.question;
        if (typeof question !== 'string' || !question.trim()) {
          return jsonResponse({ ok: false, error: 'A Knowledge Base question is required.' }, 400);
        }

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

        const startTime = performance.now();
        try {
          const ai = createGeminiClient(activeKey);
          const chunks = Array.isArray(body.chunks) ? body.chunks : [];
          const ranked = await rankKnowledgeChunks(ai, question.trim(), chunks, 5);
          const citations = ranked.results.map(({ fullText: _ft, ...cite }) => cite);

          const passagesBlock =
            ranked.results.length > 0
              ? ranked.results
                  .map(
                    (r, idx) =>
                      `[Source ${idx + 1}] Title: "${r.docTitle}" | Scope: ${r.scope}${r.workspaceName ? ` (${r.workspaceName})` : ''}\n${r.fullText}`,
                  )
                  .join('\n\n---\n\n')
              : 'No matching Knowledge Base documents were supplied for this scope.';

          const scopeLabel = typeof body.scopeLabel === 'string' ? body.scopeLabel : 'All Knowledge';
          const systemInstruction = `You are the Arvify Knowledge Base Specialist answering engineering questions strictly from verified team runbooks and repository documentation (${scopeLabel}).

GROUNDING RULES:
1. Base your answer strictly on the retrieved Knowledge Base passages provided below.
2. Cite sources inline cleanly using square brackets with the document title, e.g. [Webhook Ingestion & Idempotency Best Practices].
3. If the provided passages do not cover part of the question, state clearly what is missing instead of inventing details.
4. Keep answers concise, technical, and actionable for AI automation engineers.`;

          const genResult = await generateContentWithSmartFallback(ai, {
            requestedModel: 'auto',
            contents: `Question: ${question.trim()}\n\nRetrieved Knowledge Base Passages:\n${passagesBlock}`,
            config: { systemInstruction },
          });

          return jsonResponse({
            ok: true,
            answer: genResult.response.text || 'No grounded answer could be generated.',
            citations,
            usedEmbeddings: ranked.usedEmbeddings,
            model: genResult.usedModel,
            fallbackUsed: genResult.fallbackUsed,
            fallbackNote: genResult.fallbackNote,
            tokensUsed: genResult.response.usageMetadata?.totalTokenCount || 0,
            latencyMs: Math.round(performance.now() - startTime),
          });
        } catch (err) {
          const classified = classifyGeminiError(err);
          return jsonResponse(
            {
              ok: false,
              latencyMs: Math.round(performance.now() - startTime),
              errorCode: classified.errorCode,
              error: classified.error,
            },
            classified.httpStatus,
          );
        }
      },
    },
  },
});
