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
import { rankKnowledgeChunks, type KnowledgeChunkInput } from '@/server/knowledge.server';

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

export const Route = createFileRoute('/api/copilot/chat')({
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

        const reqBody: Record<string, unknown> = await request.json().catch(() => ({}));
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
      },
    },
  },
});
