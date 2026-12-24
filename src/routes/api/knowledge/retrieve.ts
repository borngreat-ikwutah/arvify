import { createFileRoute } from '@tanstack/react-router';
import { createGeminiClient, isAiRateLimited } from '@/server/gemini.server';
import { createCorrelationId, jsonResponse, logServerError } from '@/server/http.server';
import { verifyFirebaseBearerToken } from '@/server/firebaseAdmin.server';
import { rankKnowledgeChunks } from '@/server/knowledge.server';

export const Route = createFileRoute('/api/knowledge/retrieve')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const caller = await verifyFirebaseBearerToken(request);
        if (!caller) {
          return jsonResponse({ ok: false, error: 'Sign in to search this knowledge base.' }, 401);
        }
        if (isAiRateLimited(request, caller.uid)) {
          return jsonResponse(
            { ok: false, errorCode: 'DAILY_LIMIT_REACHED', error: 'Too many AI requests in a short window. Please wait a minute and try again.' },
            429,
          );
        }
        const body: Record<string, unknown> = await request.json().catch(() => ({}));
        const queryText = body.query;
        if (typeof queryText !== 'string' || !queryText.trim()) {
          return jsonResponse({ ok: false, error: 'A search query string is required.' }, 400);
        }

        const startTime = performance.now();
        try {
          const ai = process.env.GEMINI_API_KEY ? createGeminiClient(process.env.GEMINI_API_KEY) : null;
          const limit = Math.min(10, Math.max(1, Number(body.topK) || 5));
          const chunks = Array.isArray(body.chunks) ? body.chunks : [];
          const ranked = await rankKnowledgeChunks(ai, queryText.trim(), chunks, limit);

          return jsonResponse({
            ok: true,
            results: ranked.results.map(({ fullText: _ft, ...cite }) => cite),
            usedEmbeddings: ranked.usedEmbeddings,
            latencyMs: Math.round(performance.now() - startTime),
          });
        } catch (err) {
          const correlationId = createCorrelationId();
          logServerError(correlationId, 'knowledge/retrieve', err);
          return jsonResponse(
            {
              ok: false,
              error: 'Knowledge retrieval failed. Please try again.',
              correlationId,
            },
            500,
          );
        }
      },
    },
  },
});
