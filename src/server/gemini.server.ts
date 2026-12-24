import {
  GoogleGenAI,
  type Content,
  type GenerateContentConfig,
  type GenerateContentResponse,
} from '@google/genai';
import { clientIp, isPlaceholderServerKey } from './http.server';

export function resolveGeminiApiKey(): string | undefined {
  const envKey = process.env.GEMINI_API_KEY;
  if (typeof envKey === 'string' && !isPlaceholderServerKey(envKey)) {
    return envKey.trim();
  }
  return undefined;
}

export function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function errorText(err: unknown): string {
  if (err instanceof Error) return err.message.toLowerCase();
  if (err && typeof err === 'object') {
    const e = err as { status?: unknown; code?: unknown; message?: unknown };
    return `${e.status ?? ''} ${e.code ?? ''} ${e.message ?? ''}`.toLowerCase();
  }
  return String(err).toLowerCase();
}

function isTransientGeminiError(err: unknown): boolean {
  const raw = errorText(err);
  return (
    raw.includes('503') ||
    raw.includes('unavailable') ||
    raw.includes('overloaded') ||
    raw.includes('high demand') ||
    raw.includes('temporarily') ||
    raw.includes('econnreset') ||
    raw.includes('etimedout') ||
    raw.includes('deadline_exceeded')
  );
}

function isDailyQuotaError(err: unknown): boolean {
  const raw = errorText(err);
  return (
    raw.includes('per day') ||
    raw.includes('perday') ||
    raw.includes('daily') ||
    raw.includes('rpd') ||
    raw.includes('requests_per_day') ||
    raw.includes('generate_content_free_tier_requests') ||
    (raw.includes('quota') && (raw.includes('day') || raw.includes('limit: 20') || raw.includes('limit: 0')))
  );
}

function isRateLimitError(err: unknown): boolean {
  const raw = errorText(err);
  return raw.includes('429') || raw.includes('resource_exhausted') || raw.includes('quota') || raw.includes('rate limit');
}

function isInvalidApiKeyError(err: unknown): boolean {
  const raw = errorText(err);
  return (
    raw.includes('api_key_invalid') ||
    raw.includes('api key not valid') ||
    raw.includes('invalid api key') ||
    raw.includes('401') ||
    (raw.includes('permission_denied') && raw.includes('api key'))
  );
}

const MODEL_LABELS: Record<string, string> = {
  'gemini-3.1-flash-lite': 'Gemini 3.1 Flash-Lite',
  'gemini-4-hydrogen': 'Gemini 4 Hydrogen',
  'gemini-4-argon': 'Gemini 4 Argon',
};

function formatFriendlyModelLabel(modelId: string): string {
  return MODEL_LABELS[modelId] ?? modelId;
}

function buildModelFallbackChain(
  requestedModel: unknown,
  hasCustomUserKey = false,
): { requestedModel: string; candidates: string[] } {
  const raw = typeof requestedModel === 'string' ? requestedModel.trim().toLowerCase() : '';

  if (raw === 'gemini-4-argon') {
    return {
      requestedModel: 'gemini-4-argon',
      candidates: hasCustomUserKey
        ? ['gemini-4-argon', 'gemini-3.1-flash-lite', 'gemini-4-hydrogen']
        : ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'],
    };
  }

  if (raw === 'gemini-4-hydrogen') {
    return {
      requestedModel: 'gemini-4-hydrogen',
      candidates: ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'],
    };
  }

  // Default / Auto / Flash-Lite: prefer high-quota Gemini 3.1 Flash-Lite (~500 RPD), fall back to Gemini 4 Hydrogen
  return {
    requestedModel: 'gemini-3.1-flash-lite',
    candidates: ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'],
  };
}

export interface GenerateContentResult {
  response: GenerateContentResponse;
  usedModel: string;
  requestedModel: string;
  fallbackUsed: boolean;
  fallbackNote?: string;
}

export async function generateContentWithSmartFallback(
  ai: GoogleGenAI,
  options: {
    requestedModel?: unknown;
    hasCustomUserKey?: boolean;
    contents: string | Content[];
    config?: GenerateContentConfig;
    maxRetriesPerModel?: number;
  },
): Promise<GenerateContentResult> {
  const { requestedModel, hasCustomUserKey = false, contents, config, maxRetriesPerModel = 2 } = options;
  const { requestedModel: primaryModel, candidates } = buildModelFallbackChain(requestedModel, hasCustomUserKey);

  let lastError: unknown;
  let firstFailureWasRateLimit = false;
  let firstFailureWasBusy = false;

  for (const [mIdx, candidateModel] of candidates.entries()) {
    for (let attempt = 0; attempt <= maxRetriesPerModel; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: candidateModel,
          contents,
          ...(config ? { config } : {}),
        });

        const fallbackUsed = candidateModel !== primaryModel;
        let fallbackNote: string | undefined;
        if (fallbackUsed) {
          const usedLabel = formatFriendlyModelLabel(candidateModel);
          const primaryLabel = formatFriendlyModelLabel(primaryModel);
          fallbackNote =
            mIdx === 0 && primaryModel === 'gemini-4-argon'
              ? `Used ${usedLabel} because ${primaryLabel} requires a custom paid API key.`
              : firstFailureWasRateLimit
                ? `Used ${usedLabel} because ${primaryLabel} reached its daily limit.`
                : firstFailureWasBusy
                  ? `Used ${usedLabel} because ${primaryLabel} was temporarily busy.`
                  : `Switched to ${usedLabel} automatically for reliability.`;
        }

        return { response, usedModel: candidateModel, requestedModel: primaryModel, fallbackUsed, fallbackNote };
      } catch (err) {
        lastError = err;
        if (isInvalidApiKeyError(err)) throw err;

        const isDaily = isDailyQuotaError(err);
        const isRate = isRateLimitError(err);
        const isTransient = isTransientGeminiError(err);

        if (mIdx === 0) {
          if (isRate || isDaily) firstFailureWasRateLimit = true;
          if (isTransient) firstFailureWasBusy = true;
        }

        // If daily limit is hit, skip retries on this model and try fallback model right away
        if (isDaily) break;

        // Exponential backoff on 429 burst or 503 transient errors before retrying or falling back
        if (attempt < maxRetriesPerModel && (isTransient || isRate)) {
          const backoffMs = 600 * Math.pow(2, attempt) + Math.floor(Math.random() * 150);
          await new Promise((resolve) => setTimeout(resolve, backoffMs));
          continue;
        }

        // Move to next fallback model in chain
        break;
      }
    }
  }

  throw lastError;
}

export function classifyGeminiError(err: unknown): {
  httpStatus: number;
  errorCode: string;
  error: string;
} {
  const raw = errorText(err);
  if (
    raw.includes('api_key_invalid') ||
    raw.includes('api key not valid') ||
    raw.includes('invalid api key') ||
    raw.includes('permission_denied') ||
    raw.includes('401') ||
    raw.includes('403')
  ) {
    return {
      httpStatus: 503,
      errorCode: 'AI_UNAVAILABLE',
      error: 'Built-in AI is temporarily unavailable. Please try again in a few minutes.',
    };
  }
  if (isRateLimitError(err) || isDailyQuotaError(err)) {
    return {
      httpStatus: 429,
      errorCode: 'DAILY_LIMIT_REACHED',
      error: 'Built-in AI is busy right now or has reached today’s shared limit. Please try again shortly.',
    };
  }
  if (isTransientGeminiError(err) || raw.includes('504')) {
    return {
      httpStatus: 503,
      errorCode: 'MODEL_BUSY',
      error: 'The AI is temporarily unavailable. Please try again in a few minutes.',
    };
  }
  if (raw.includes('404') || raw.includes('not_found')) {
    return {
      httpStatus: 400,
      errorCode: 'MODEL_UNAVAILABLE',
      error: 'The selected AI model is temporarily unavailable. Please try Flash-Lite instead.',
    };
  }
  return {
    httpStatus: 502,
    errorCode: 'AI_REQUEST_FAILED',
    error: 'The AI is temporarily unavailable. Please try again in a few minutes.',
  };
}

const aiRateLimits = new Map<string, number[]>();

/**
 * AI rate limit (30/min). Callers that already verified a Firebase token
 * pass `caller.uid` so the bucket is per-user and cannot be spoofed or
 * shared via a NAT'd IP; the client-IP bucket remains the fallback for
 * unauthenticated legacy callers.
 */
export function isAiRateLimited(request: Request, uid?: string): boolean {
  const key = uid ? `user:${uid}` : `ip:${clientIp(request)}`;
  const now = Date.now();
  const cutoff = now - 60_000;
  // Bound growth: only sweep stale keys when the map gets large.
  if (aiRateLimits.size > 1000) {
    for (const [k, stamps] of aiRateLimits) {
      const fresh = stamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) aiRateLimits.delete(k);
      else aiRateLimits.set(k, fresh);
    }
  }
  const recent = (aiRateLimits.get(key) || []).filter((ts) => ts > cutoff);
  if (recent.length >= 30) {
    aiRateLimits.set(key, recent);
    return true;
  }
  recent.push(now);
  aiRateLimits.set(key, recent);
  return false;
}
