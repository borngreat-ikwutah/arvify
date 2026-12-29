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

type Citation = {
  docId: string;
  docTitle: string;
  scope: 'global' | 'repository';
  workspaceId?: string;
  workspaceName?: string;
  chunkId: string;
  excerpt: string;
  score: number;
};

export const Route = createFileRoute('/api/agents/evaluate')({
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

        const startTime = performance.now();
        try {
          const ai = createGeminiClient(activeKey);
          const userPrompt = typeof body.userPrompt === 'string' ? body.userPrompt : undefined;
          const evalQuery = userPrompt || 'Perform an operational check on current configuration.';
          const knowledgeChunks = Array.isArray(body.knowledgeChunks) ? body.knowledgeChunks : [];

          let groundedCitations: Citation[] = [];
          let groundedContextBlock = '';
          if (knowledgeChunks.length > 0) {
            const ranked = await rankKnowledgeChunks(ai, evalQuery, knowledgeChunks, 4);
            if (ranked.results.length > 0) {
              groundedCitations = ranked.results.map(({ fullText: _ft, ...cite }) => cite);
              groundedContextBlock = `\n\nGROUNDED KNOWLEDGE BASE CONTEXT:\nUse the following verified engineering documents when answering and cite relevant sources inline as [Document Title].\n${ranked.results
                .map(
                  (r, i) =>
                    `[${i + 1}] "${r.docTitle}" (${r.scope}${r.workspaceName ? ` · ${r.workspaceName}` : ''}):\n${r.fullText}`,
                )
                .join('\n\n')}`;
            }
          }

          const instructions = Array.isArray(body.instructions) ? body.instructions : [];
          const formattedInstructions =
            instructions.length > 0
              ? `\nOperating Instructions:\n${(instructions as string[]).map((i, idx) => `${idx + 1}. ${i}`).join('\n')}`
              : '';
          const systemInstruction = [
            typeof body.systemPrompt === 'string' ? body.systemPrompt : '',
            formattedInstructions,
            groundedContextBlock,
          ]
            .filter(Boolean)
            .join('\n');

          const genResult = await generateContentWithSmartFallback(ai, {
            requestedModel: body.model as string | undefined,
            hasCustomUserKey: false,
            contents: evalQuery,
            config: systemInstruction ? { systemInstruction } : undefined,
          });

          return jsonResponse({
            ok: true,
            response: genResult.response.text || 'Assistant completed reasoning with empty output.',
            latencyMs: Math.round(performance.now() - startTime),
            tokensUsed: genResult.response.usageMetadata?.totalTokenCount || 0,
            model: genResult.usedModel,
            requestedModel: genResult.requestedModel,
            fallbackUsed: genResult.fallbackUsed,
            fallbackNote: genResult.fallbackNote,
            citations: groundedCitations,
            timestamp: new Date().toISOString(),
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
