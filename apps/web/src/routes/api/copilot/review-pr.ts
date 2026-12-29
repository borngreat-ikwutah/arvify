import { createFileRoute } from '@tanstack/react-router';
import { Type } from '@google/genai';
import {
  classifyGeminiError,
  createGeminiClient,
  generateContentWithSmartFallback,
  isAiRateLimited,
  resolveGeminiApiKey,
} from '@/server/gemini.server';
import { jsonResponse } from '@/server/http.server';
import { verifyFirebaseBearerToken } from '@/server/firebaseAdmin.server';

type ChangedFile = { path: string; additions?: number; deletions?: number; diffSnippet?: string };

export const Route = createFileRoute('/api/copilot/review-pr')({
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
          const changedFiles = Array.isArray(body.changedFiles) ? (body.changedFiles as ChangedFile[]) : [];
          const filesContext =
            changedFiles.length > 0
              ? changedFiles
                  .slice(0, 8)
                  .map(
                    (f) =>
                      `File: ${f.path} (+${f.additions || 0} / -${f.deletions || 0})\nSnippet:\n${String(f.diffSnippet || '').slice(0, 1500)}`,
                  )
                  .join('\n\n---\n\n')
              : 'No diff snippets provided.';

          const diffSummary = (body.diffSummary || {}) as {
            filesChanged?: number;
            additions?: number;
            deletions?: number;
          };
          const prompt = `Review this Pull Request in an AI automation & agent repository (n8n JSON, Dify DSL YAML, AI prompts, configs).
PR Title: ${String(body.title || 'Untitled PR')}
Description: ${String(body.description || 'None')}
Branches: ${String(body.sourceBranch || '')} -> ${String(body.targetBranch || '')}
Diff Summary: ${diffSummary.filesChanged || 0} file(s), +${diffSummary.additions || 0}, -${diffSummary.deletions || 0}

Changed Files & Diff Context:
${filesContext}

Check carefully for:
1. Hardcoded API keys, Bearer tokens, or private localhost URLs that belong in Secure Vault.
2. Unhandled webhook / HTTP retry errors, missing fallback branches, or circular workflow DAG edges.
3. AI prompt injection vectors, missing output constraints, or brittle YAML/JSON structure.`;

          const genResult = await generateContentWithSmartFallback(ai, {
            requestedModel: 'auto',
            contents: prompt,
            config: {
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  verdict: {
                    type: Type.STRING,
                    description: 'Must be one of: approve, comment, request_changes',
                  },
                  summary: {
                    type: Type.STRING,
                    description: 'Concise 2-3 sentence architectural summary of the PR impact.',
                  },
                  securityChecksPassed: {
                    type: Type.BOOLEAN,
                    description:
                      'False if any hardcoded keys, tokens, or risky unauthenticated webhooks appear.',
                  },
                  suggestions: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        file: { type: Type.STRING },
                        severity: {
                          type: Type.STRING,
                          description: 'Must be one of: info, warning, critical',
                        },
                        comment: { type: Type.STRING },
                      },
                      required: ['file', 'severity', 'comment'],
                    },
                  },
                },
                required: ['verdict', 'summary', 'securityChecksPassed', 'suggestions'],
              },
            },
          });

          const parsed = JSON.parse(genResult.response.text || '{}') as {
            verdict?: string;
            summary?: string;
            securityChecksPassed?: boolean;
            suggestions?: unknown[];
          };
          const normalizedVerdict = ['approve', 'comment', 'request_changes'].includes(parsed.verdict || '')
            ? parsed.verdict
            : 'comment';

          return jsonResponse({
            ok: true,
            review: {
              verdict: normalizedVerdict,
              summary: parsed.summary || 'Automated inspection completed.',
              securityChecksPassed: Boolean(parsed.securityChecksPassed),
              suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : [],
              reviewedAt: new Date().toISOString(),
            },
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
