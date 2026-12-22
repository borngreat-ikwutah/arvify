import { createFileRoute } from '@tanstack/react-router';
import { createGeminiClient } from '@/server/gemini.server';
import { jsonResponse } from '@/server/http.server';
import { rankKnowledgeChunks } from '@/server/knowledge.server';

export const Route = createFileRoute('/api/knowledge/retrieve')({
  server: {
    handlers: {
      POST: async ({ request }) => {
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
          return jsonResponse(
            {
              ok: false,
              error: `Knowledge retrieval error: ${err instanceof Error ? err.message : 'Failed to rank passages'}`,
            },
            500,
          );
        }
      },
    },
  },
});
