import { Hono } from 'hono';
import { Type } from '@google/genai';
import {
  classifyGeminiError,
  createGeminiClient,
  generateContentWithSmartFallback,
  isAiRateLimited,
  resolveGeminiApiKey,
} from '../shared/gemini';
import { jsonResponse } from '../shared/http';
import { getCaller } from '../auth';
import { rankKnowledgeChunks, type KnowledgeChunkInput } from '../knowledge/rank';

type ChatMessage = { role?: string; sender?: string; text?: string };
type WorkspaceContextLike = { name?: string; environment?: string } | undefined;
type WorkflowLike = { name?: string; nodes?: unknown[]; triggerType?: string } | undefined;
type AgentLike = { name?: string; model?: string; status?: string } | undefined;

function buildSystemInstruction(args: {
  workspaceContext: WorkspaceContextLike;
  activeSection: string | undefined;
  activeWorkflow: WorkflowLike;
  activeAgent: AgentLike;
  knowledgeContextSection: string;
}): string {
  const { workspaceContext, activeSection, activeWorkflow, activeAgent, knowledgeContextSection } = args;
  return `You are Arvify AI, an expert AI Automation Architect & Agent Engineering Specialist inside the Arvify Platform (Arvify — AI Automation & Agent Management Platform).

Your mission is to help technical users design, configure, troubleshoot, document, and connect automated workflows and autonomous AI agents.

CORE EXPERTISE:
1. AI Automation & Workflow Architecture:
   - Node-based workflow graphs, trigger types (Webhook, Manual, Cron Schedule, Inbound Events).
   - n8n integration, node topologies, credential handling, sub-workflows.
   - Dify DSL workflows & Make (Integromat) / Zapier webhook bridges and data mapping.
   - HTTP Requests, API authentication (Bearer, OAuth2, API Keys, HMAC Webhook signatures).
   - JSON transformations, schema validation, JMESPath/JSONata concepts, filtering and conditional branching.
2. Autonomous AI Agents:
   - System instruction crafting, operating guidelines, persona design.
   - Tool connectivity: Webhooks, API tools, knowledge retrieval, memory buffers.
   - Models: Google Gemini (gemini-4-hydrogen, gemini-4-argon).
   - Evaluation, reasoning discipline.
3. Troubleshooting & Observability:
   - Diagnosing rate limits, HTTP error codes (401, 403, 404, 502, 504), timeout handling, exponential backoff with jitter.
   - Webhook idempotency keys, duplicate suppression.

CONVERSATIONAL RULES:
- Maintain full multi-turn conversational context. Build upon earlier questions naturally.
- When a user asks follow-up questions, acknowledge the established context without restarting explanations from scratch.
- If the user asks for a workflow or agent design, provide a clear, step-by-step automation breakdown with triggers and actions.
- If providing code or JSON, format it in clean, tagged code blocks (\`\`\`json or \`\`\`typescript).
- Be crisp, practical, and architecturally accurate. Avoid fluffy marketing language.

CURRENT APPLICATION CONTEXT:
${workspaceContext ? `- Active Workspace: ${workspaceContext.name} (${workspaceContext.environment || 'development'})` : ''}
${activeSection ? `- Current Navigation View: ${activeSection}` : ''}
${activeWorkflow ? `- Active Workflow in Studio: "${activeWorkflow.name}" (${activeWorkflow.nodes?.length || 0} nodes, trigger: ${activeWorkflow.triggerType || 'webhook'})` : ''}
${activeAgent ? `- Active AI Agent: "${activeAgent.name}" (Model: ${activeAgent.model || 'gemini-4-hydrogen'}, status: ${activeAgent.status || 'configured'})` : ''}
${knowledgeContextSection}`;

}

type FileSummary = { path: string; type?: string; preview?: string };

type ChangedFile = { path: string; additions?: number; deletions?: number; diffSnippet?: string };

export function createCopilotRoutes() {
  const app = new Hono();
  app.post('/chat', async (c) => {
    const request = c.req.raw;
    const caller = await getCaller(request);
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

    const reqBody: Record<string, unknown> = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const messages = Array.isArray(reqBody.messages) ? (reqBody.messages as ChatMessage[]) : [];
    const knowledgeChunks = Array.isArray(reqBody.knowledgeChunks)
      ? (reqBody.knowledgeChunks as KnowledgeChunkInput[])
      : [];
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
    if (messages.length === 0) {
      return jsonResponse({ ok: false, error: 'Messages array is required.' }, 400);
    }

    const startTime = performance.now();
    try {
      const ai = createGeminiClient(activeKey);
      const latestUserMessage =
        [...messages].reverse().find((m) => m.role === 'user' || m.sender === 'user')?.text || '';

      let groundedCitations: Array<Record<string, unknown>> = [];
      let knowledgeContextSection = '';

      if (knowledgeChunks.length > 0 && latestUserMessage) {
        const ranked = await rankKnowledgeChunks(ai, String(latestUserMessage), knowledgeChunks, 4);
        if (ranked.results.length > 0) {
          groundedCitations = ranked.results.map(({ fullText: _ft, ...cite }) => cite);
          knowledgeContextSection = `\nGROUNDED TEAM & REPOSITORY KNOWLEDGE BASE:\nWhen relevant to the user's question, prioritize these verified Arvify runbooks & specs and cite them inline as [Document Title]:\n${ranked.results
            .map(
              (r, i) =>
                `[${i + 1}] "${r.docTitle}" (${r.scope}${r.workspaceName ? ` \u00b7 ${r.workspaceName}` : ''}):\n${r.fullText}`,
            )
            .join('\n\n')}\n`;
        }
      }

      const systemInstruction = buildSystemInstruction({
        workspaceContext: reqBody.workspaceContext as WorkspaceContextLike,
        activeSection: typeof reqBody.activeSection === 'string' ? reqBody.activeSection : undefined,
        activeWorkflow: reqBody.activeWorkflow as WorkflowLike,
        activeAgent: reqBody.activeAgent as AgentLike,
        knowledgeContextSection,
      });

      const formattedContents = messages.map((m) => ({
        role: m.role === 'assistant' || m.role === 'model' ? 'model' : 'user',
        parts: [{ text: String(m.text || '') }],
      }));

      const genResult = await generateContentWithSmartFallback(ai, {
        requestedModel: typeof reqBody.model === 'string' ? reqBody.model : 'auto',
        hasCustomUserKey: false,
        contents: formattedContents,
        config: { systemInstruction },
      });

      const response = genResult.response;
      const replyText = response.text || 'Arvify AI completed reasoning with empty response.';

      let proposal: Record<string, unknown> | undefined;
      if (replyText.includes('```json') && (replyText.toLowerCase().includes('"nodes"') || replyText.toLowerCase().includes('"trigger"'))) {
        try {
          const match = replyText.match(/```json\s*([\s\S]*?)\s*```/);
          if (match?.[1]) {
            const parsed = JSON.parse(match[1]) as Record<string, unknown>;
            if (parsed.nodes || parsed.workflowName || parsed.name) {
              proposal = {
                type: 'workflow',
                title: parsed.workflowName || parsed.name || 'AI-Generated Workflow',
                description: parsed.description || 'Generated by Arvify AI specialist',
                payload: parsed,
              };
            }
          }
        } catch {
          // Non-blocking JSON extraction.
        }
      } else if (replyText.toLowerCase().includes('system prompt') && replyText.includes('```')) {
        const codeMatch = replyText.match(/```(?:[a-zA-Z]*\n)?([\s\S]*?)```/);
        if (codeMatch?.[1] && codeMatch[1].length > 40) {
          proposal = {
            type: 'agent',
            title: 'Agent Configuration Draft',
            description: 'System instructions drafted by Arvify AI',
            payload: { systemPrompt: codeMatch[1].trim() },
          };
        }
      }

      return jsonResponse({
        ok: true,
        text: replyText,
        proposal,
        citations: groundedCitations,
        latencyMs: Math.round(performance.now() - startTime),
        tokensUsed: response.usageMetadata?.totalTokenCount || 0,
        model: genResult.usedModel,
        requestedModel: genResult.requestedModel,
        fallbackUsed: genResult.fallbackUsed,
        fallbackNote: genResult.fallbackNote,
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
  });
  app.post('/generate-readme', async (c) => {
    const request = c.req.raw;
    const caller = await getCaller(request);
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

    const body: Record<string, unknown> = (await request.json().catch(() => ({}))) as Record<string, unknown>;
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
  });
  app.post('/review-pr', async (c) => {
    const request = c.req.raw;
    const caller = await getCaller(request);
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

    const body: Record<string, unknown> = (await request.json().catch(() => ({}))) as Record<string, unknown>;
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
  });
  return app;
}
