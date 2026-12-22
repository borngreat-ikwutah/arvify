import type { N8nWorkflow } from '../../shared/types/index';

/**
 * Editable credit pricing & daily refill configuration for Arvify.
 *
 * MODEL OVERVIEW:
 * Arvify uses a hybrid model inspired by Claude:
 *  - Daily free refill (like consumer app rolling resets): signed-in accounts
 *    are automatically restored up to `DAILY_REFILL_TARGET` free credits each
 *    new calendar day. Purchased credits above that target are never touched.
 *  - Token-based AI pricing (like Claude API): AI steps bill proportionally
 *    for input tokens and output tokens, with output tokens weighted higher
 *    than input tokens (3x by default).
 */
export const CREDIT_COSTS = {
  /** Fallback flat rate only used if no prompt/token estimate is available. */
  ai_step: 3,
  workflow_run: 1,
  conversion: 5,
} as const;

export const TOKEN_PRICING = {
  /** Credits charged per 1,000 input (prompt) tokens. */
  inputCreditsPer1kTokens: 1,
  /** Credits charged per 1,000 output (completion) tokens — weighted higher like Claude API. */
  outputCreditsPer1kTokens: 3,
  /** Minimum charge for any AI step execution. */
  minAiStepCredits: 1,
  /** Standard LLM approximation (~4 characters per token for English text). */
  charsPerToken: 4,
  /** Default expected output tokens when estimating an AI step before running. */
  defaultExpectedOutputTokens: 350,
} as const;

export const WELCOME_BONUS_CREDITS = 50;
export const DAILY_REFILL_ENABLED = true;
/** Free balance floor restored once per new calendar day for signed-in users. */
export const DAILY_REFILL_TARGET = 50;
export const LOW_BALANCE_THRESHOLD = 20;

export interface CreditPack {
  id: 'starter' | 'builder' | 'pro';
  name: string;
  credits: number;
  /** Placeholder display price until live billing is connected. */
  priceLabel: string;
  /** Placeholder price in USD cents for future payment provider integration. */
  priceCents: number;
  tagline: string;
  perThousandLabel: string;
  popular?: boolean;
}

export const CREDIT_PACKS: CreditPack[] = [
  {
    id: 'starter',
    name: 'Starter',
    credits: 500,
    priceLabel: '$9',
    priceCents: 900,
    tagline: 'Great for exploring templates and occasional runs.',
    perThousandLabel: '$18 / 1k credits',
  },
  {
    id: 'builder',
    name: 'Builder',
    credits: 2000,
    priceLabel: '$29',
    priceCents: 2900,
    tagline: 'Best for active builders running daily AI workflows.',
    perThousandLabel: '$14.50 / 1k credits',
    popular: true,
  },
  {
    id: 'pro',
    name: 'Pro',
    credits: 10000,
    priceLabel: '$99',
    priceCents: 9900,
    tagline: 'Built for teams, agencies, and high-volume automation.',
    perThousandLabel: '$9.90 / 1k credits',
  },
];

export interface TokenUsageEstimate {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  rawCredits: number;
  credits: number;
}

/**
 * Estimates token count from plain text using the standard ~4 chars/token heuristic.
 * In production, replace with actual tokenizer counts returned by the model provider.
 */
export function estimateTokensFromText(text?: string | null): number {
  const clean = (text || '').trim();
  if (!clean) return 0;
  return Math.max(1, Math.ceil(clean.length / TOKEN_PRICING.charsPerToken));
}

/**
 * Calculates token-based credit cost for an AI step, billing input and output
 * tokens separately (output costs 3x input by default, similar to Claude API).
 */
export function calculateTokenCredits(
  inputTokens: number,
  outputTokens: number
): TokenUsageEstimate {
  const safeIn = Math.max(0, Math.round(inputTokens));
  const safeOut = Math.max(0, Math.round(outputTokens));
  const rawCredits =
    (safeIn / 1000) * TOKEN_PRICING.inputCreditsPer1kTokens +
    (safeOut / 1000) * TOKEN_PRICING.outputCreditsPer1kTokens;
  const credits = Math.max(TOKEN_PRICING.minAiStepCredits, Math.ceil(rawCredits));

  return {
    inputTokens: safeIn,
    outputTokens: safeOut,
    totalTokens: safeIn + safeOut,
    rawCredits: Number(rawCredits.toFixed(2)),
    credits,
  };
}

/**
 * Estimates an AI step's input/output tokens and credit cost from its prompt text.
 */
export function estimateAiStepTokenCost(
  inputText?: string | null,
  expectedOutputTokens: number = TOKEN_PRICING.defaultExpectedOutputTokens
): TokenUsageEstimate {
  const promptTokens = estimateTokensFromText(inputText);
  // Include a small base overhead for system instructions / JSON wrapper.
  const inputTokens = Math.max(60, promptTokens + 40);
  const outputTokens = Math.max(80, Math.round(expectedOutputTokens));
  return calculateTokenCredits(inputTokens, outputTokens);
}

function extractNodePromptText(node: unknown): string {
  const n = node as {
    name?: string;
    config?: Record<string, any>;
    parameters?: Record<string, any>;
  };
  const cfg = { ...(n?.parameters || {}), ...(n?.config || {}) };
  const parts = [
    cfg.input,
    cfg.inputMessage,
    cfg.message,
    cfg.prompt,
    cfg.systemPrompt,
    cfg.instructions,
    cfg.text,
    cfg.body,
  ]
    .filter((v) => typeof v === 'string' && v.trim().length > 0)
    .map(String);

  return parts.length > 0 ? parts.join(' ') : n?.name || '';
}

export interface WorkflowCostEstimate {
  baseRunCost: number;
  aiStepCount: number;
  aiStepCost: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  total: number;
}

/**
 * Computes workflow run cost combining the base run fee with token-based
 * estimates for every AI step on the canvas.
 */
export function estimateWorkflowRunCost(
  workflow?: Pick<N8nWorkflow, 'nodes'> | null
): WorkflowCostEstimate {
  const nodes = workflow?.nodes || [];
  const aiNodes = nodes.filter((node) => {
    const anyNode = node as unknown as {
      type?: string;
      appId?: string;
      data?: { appId?: string; type?: string };
    };
    const appId = anyNode.appId || anyNode.data?.appId;
    const nodeType = anyNode.type || anyNode.data?.type;
    return (
      appId === 'ai_step' ||
      nodeType === 'ai_agent' ||
      nodeType === 'ai_step' ||
      nodeType === 'ai_assistant'
    );
  });

  let inputTokens = 0;
  let outputTokens = 0;
  let aiStepCost = 0;

  for (const node of aiNodes) {
    const est = estimateAiStepTokenCost(extractNodePromptText(node));
    inputTokens += est.inputTokens;
    outputTokens += est.outputTokens;
    aiStepCost += est.credits;
  }

  const baseRunCost = CREDIT_COSTS.workflow_run;

  return {
    baseRunCost,
    aiStepCount: aiNodes.length,
    aiStepCost,
    inputTokens,
    outputTokens,
    totalTokens: inputTokens + outputTokens,
    total: baseRunCost + aiStepCost,
  };
}
