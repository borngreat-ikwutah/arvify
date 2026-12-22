import { VaultSecret } from '../../shared/types/index';

export type AiKeySource = 'vault' | 'custom' | 'server' | 'none';

export interface ResolvedAiKeyStatus {
  effectiveUserKey?: string;
  source: AiKeySource;
  hasAvailableKey: boolean;
  hasLockedVaultKey: boolean;
  badgeState: 'ready' | 'daily_limit' | 'key_needed';
  badgeLabel: 'AI Ready' | 'Daily limit reached' | 'API Key Needed';
}

export type FriendlyAiErrorKind =
  | 'missing_key'
  | 'invalid_key'
  | 'daily_limit'
  | 'guest_limit'
  | 'busy'
  | 'rate_limit'
  | 'network'
  | 'unknown';

export interface FriendlyAiError {
  kind: FriendlyAiErrorKind;
  title: string;
  message: string;
  showVaultButton: boolean;
  showSignInButton?: boolean;
}

export const GUEST_MAX_AI_EVALS = 8;
const GUEST_EVAL_STORAGE_KEY = 'arvify_guest_ai_eval_count';

export interface GuestAiEvalUsage {
  used: number;
  limit: number;
  remaining: number;
}

export function getGuestAiEvalUsage(): GuestAiEvalUsage {
  try {
    const raw = sessionStorage.getItem(GUEST_EVAL_STORAGE_KEY);
    const parsed = raw ? Number(raw) : 0;
    const used = Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
    return {
      used,
      limit: GUEST_MAX_AI_EVALS,
      remaining: Math.max(0, GUEST_MAX_AI_EVALS - used)
    };
  } catch {
    return { used: 0, limit: GUEST_MAX_AI_EVALS, remaining: GUEST_MAX_AI_EVALS };
  }
}

export function incrementGuestAiEvalUsage(): GuestAiEvalUsage {
  const current = getGuestAiEvalUsage();
  const nextUsed = Math.min(GUEST_MAX_AI_EVALS, current.used + 1);
  try {
    sessionStorage.setItem(GUEST_EVAL_STORAGE_KEY, String(nextUsed));
  } catch {
    // Ignore storage restrictions
  }
  return {
    used: nextUsed,
    limit: GUEST_MAX_AI_EVALS,
    remaining: Math.max(0, GUEST_MAX_AI_EVALS - nextUsed)
  };
}

export function getModelDisplayName(modelId?: string | null): string {
  const m = String(modelId || '').toLowerCase();
  if (!m || m === 'auto' || m.includes('3.1-flash-lite') || m.includes('3.5-flash-lite')) {
    return 'Gemini 3.1 Flash-Lite';
  }
  if (m.includes('hydrogen') || m.includes('3.8-flash') || m.includes('3.6-flash')) {
    return 'Gemini 4 Hydrogen';
  }
  if (m.includes('argon')) return 'Gemini 4 Argon';
  if (m.includes('neon')) return 'Gemini 4 Neon';
  if (m.includes('carbon')) return 'Gemini 4 Carbon';
  return modelId || 'Gemini 3.1 Flash-Lite';
}

export function isPlaceholderAiKey(val?: string | null): boolean {
  if (!val || typeof val !== 'string') return true;
  const trimmed = val.trim();
  if (!trimmed || trimmed.length < 8) return true;
  const lower = trimmed.toLowerCase();
  if (
    trimmed === 'sk_live_demo_init_0942_unlocked' ||
    trimmed === 'AIzaSyA891283jkl-9831kl98a83210-PROD' ||
    lower.includes('sample') ||
    lower.includes('demo_init') ||
    lower.includes('placeholder') ||
    lower.includes('your_api_key') ||
    lower.includes('your-api-key')
  ) {
    return true;
  }
  return false;
}

export function isGeminiVaultSecret(secret: VaultSecret): boolean {
  const name = (secret.name || '').toLowerCase();
  const desc = (secret.description || '').toLowerCase();
  const tags = (secret.tags || []).map((t) => t.toLowerCase());
  return (
    name.includes('gemini') ||
    tags.includes('gemini') ||
    desc.includes('gemini api key') ||
    name === 'google_ai_key' ||
    name === 'google_gemini_key'
  );
}

/**
 * Finds the active decrypted Gemini API key from Secure Vault cache,
 * ignoring mock/placeholder demo secrets.
 */
export function findVaultGeminiKey(
  vaultSecrets: VaultSecret[],
  decryptedCache: Record<string, string>
): { vaultGeminiKey?: string; hasLockedVaultGeminiKey: boolean } {
  const candidates = (vaultSecrets || []).filter((s) => isGeminiVaultSecret(s));
  if (candidates.length === 0) {
    return { vaultGeminiKey: undefined, hasLockedVaultGeminiKey: false };
  }

  const sorted = [...candidates].sort((a, b) => {
    const score = (s: VaultSecret) => {
      const n = (s.name || '').toLowerCase();
      let pts = 0;
      if (n === 'gemini api key' || n === 'gemini_api_key') pts += 4;
      if (s.environment === 'production') pts += 2;
      if (decryptedCache[s.id]) pts += 3;
      return pts;
    };
    return score(b) - score(a);
  });

  let hasLockedRealKey = false;
  for (const sec of sorted) {
    const cached = decryptedCache[sec.id];
    if (cached && !isPlaceholderAiKey(cached)) {
      return { vaultGeminiKey: cached.trim(), hasLockedVaultGeminiKey: false };
    }
    if (sec.id !== 'sec_01' && !isPlaceholderAiKey(sec.decryptedValue || null)) {
      hasLockedRealKey = true;
    } else if (sec.id !== 'sec_01' && !sec.decryptedValue && sec.ciphertext && sec.iv && sec.authTag) {
      hasLockedRealKey = true;
    }
  }

  return { vaultGeminiKey: undefined, hasLockedVaultGeminiKey: hasLockedRealKey };
}

/**
 * Resolves the built-in AI readiness state.
 * Built-in server AI works for both Guest Mode and Signed-In users without requiring personal API keys.
 */
export function resolveAiKeyStatus(params: {
  vaultGeminiKey?: string;
  customApiKey?: string;
  hasLockedVaultGeminiKey?: boolean;
  serverHasGeminiKey?: boolean | null;
  isGuestMode?: boolean;
  dailyLimitReached?: boolean;
}): ResolvedAiKeyStatus {
  const {
    serverHasGeminiKey = null,
    dailyLimitReached = false
  } = params;

  const isServiceAvailable = serverHasGeminiKey !== false;
  const source: AiKeySource = isServiceAvailable ? 'server' : 'none';
  const hasAvailableKey = isServiceAvailable;

  const badgeState: ResolvedAiKeyStatus['badgeState'] = !hasAvailableKey
    ? 'key_needed'
    : dailyLimitReached
    ? 'daily_limit'
    : 'ready';

  const badgeLabel: ResolvedAiKeyStatus['badgeLabel'] =
    badgeState === 'ready'
      ? 'AI Ready'
      : badgeState === 'daily_limit'
      ? 'Daily limit reached'
      : 'AI Ready';

  return {
    effectiveUserKey: undefined,
    source,
    hasAvailableKey,
    hasLockedVaultKey: false,
    badgeState,
    badgeLabel
  };
}

export function getMissingKeyMessage(_hasLockedVaultKey = false): string {
  return 'Built-in AI is temporarily unavailable. Please try again in a few minutes.';
}

export function getGuestLimitError(): FriendlyAiError {
  return {
    kind: 'guest_limit',
    title: 'Guest Session Limit Reached',
    message: `You have used all ${GUEST_MAX_AI_EVALS} free AI runs for this Guest session. Please sign in to continue testing without session limits.`,
    showVaultButton: false,
    showSignInButton: true
  };
}

/**
 * Translates raw server/SDK/network errors into clear, beginner-friendly messages.
 * Never returns raw JSON blobs, stack traces, or prompts users to paste Gemini API keys.
 */
export function formatFriendlyAiError(
  rawError?: string | null,
  errorCode?: string | null,
  options?: { isGuestMode?: boolean; hasLockedVaultKey?: boolean }
): FriendlyAiError {
  const code = String(errorCode || '').toUpperCase();
  const msg = String(rawError || '');
  const lower = msg.toLowerCase();

  if (code === 'GUEST_LIMIT_REACHED') {
    return getGuestLimitError();
  }

  if (
    code === 'MISSING_API_KEY' ||
    code === 'INVALID_API_KEY' ||
    code === 'AI_UNAVAILABLE' ||
    lower.includes('needs a gemini api key') ||
    lower.includes('requires a server gemini api key') ||
    lower.includes('requires a configured gemini api key') ||
    lower.includes('api key not configured') ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('invalid or expired') ||
    lower.includes('invalid api key') ||
    lower.includes('permission_denied') ||
    lower.includes('403')
  ) {
    return {
      kind: 'busy',
      title: 'AI Temporarily Unavailable',
      message: 'Built-in AI is temporarily unavailable. Please try again in a few minutes.',
      showVaultButton: false,
      showSignInButton: false
    };
  }

  if (
    code === 'DAILY_LIMIT_REACHED' ||
    code === 'RATE_LIMITED' ||
    lower.includes('daily ai limit') ||
    lower.includes('midnight pacific') ||
    lower.includes('resource_exhausted') ||
    lower.includes('429') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    return {
      kind: 'daily_limit',
      title: 'AI Limit Reached',
      message:
        'Built-in AI is busy right now or has reached today’s shared limit. Please try again shortly.',
      showVaultButton: false,
      showSignInButton: Boolean(options?.isGuestMode)
    };
  }

  if (
    code === 'MODEL_BUSY' ||
    code === 'MODEL_OVERLOADED' ||
    lower.includes('unavailable') ||
    lower.includes('overloaded') ||
    lower.includes('high demand') ||
    lower.includes('currently busy') ||
    lower.includes('503') ||
    lower.includes('deadline_exceeded')
  ) {
    return {
      kind: 'busy',
      title: 'AI Temporarily Unavailable',
      message: 'The AI is temporarily unavailable. Please try again in a few minutes.',
      showVaultButton: false,
      showSignInButton: false
    };
  }

  if (
    lower.includes('failed to fetch') ||
    lower.includes('network') ||
    lower.includes('host unreachable') ||
    lower.includes('econnrefused')
  ) {
    return {
      kind: 'network',
      title: 'Connection Issue',
      message: 'Could not reach the AI service right now. Please check your connection and try again.',
      showVaultButton: false,
      showSignInButton: false
    };
  }

  const looksTechnical =
    msg.includes('{') ||
    msg.includes('}') ||
    lower.includes('exception') ||
    lower.includes('stack') ||
    lower.includes('googlegenai') ||
    msg.length > 180;

  return {
    kind: 'unknown',
    title: 'AI Unavailable',
    message:
      looksTechnical || !msg.trim()
        ? 'The AI is temporarily unavailable. Please try again in a few minutes.'
        : msg.trim(),
    showVaultButton: false,
    showSignInButton: false
  };
}
