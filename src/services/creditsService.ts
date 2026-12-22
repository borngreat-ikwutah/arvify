import {
  DAILY_REFILL_ENABLED,
  DAILY_REFILL_TARGET,
  WELCOME_BONUS_CREDITS,
} from '../config/creditsConfig';

/**
 * ============================================================================
 * Arvify Credits Service (Demo Mode — In-Memory Ledger)
 * ============================================================================
 *
 * SECURITY & PRODUCTION NOTE:
 * In production, `spendCredits`, `addCredits`, and `ensureDailyRefill` MUST
 * run on the server atomically (for example, inside a PostgreSQL transaction
 * via a Supabase RPC / Edge Function with row-level locking). The client must
 * NEVER be trusted to compute, validate, or mutate credit balances directly.
 *
 * BALANCE INVARIANT:
 * Balance is ALWAYS derived by summing `amount` across all ledger
 * transactions for a user. There is intentionally NO stored or directly
 * editable balance number anywhere in this module.
 *
 * SUPABASE MIGRATION PATH:
 * Each function below includes a comment marking the exact Supabase query or
 * RPC call that will replace the in-memory ledger array when a real backend
 * is connected.
 * ============================================================================
 */

export type CreditTransactionType =
  | 'purchase'
  | 'usage'
  | 'refund'
  | 'bonus'
  | 'daily_refill'
  | 'marketplace_sale'
  | 'marketplace_purchase';

export interface CreditTransaction {
  id: string;
  userId: string;
  /** Positive = credits added, negative = credits spent. */
  amount: number;
  type: CreditTransactionType;
  description: string;
  relatedId?: string;
  createdAt: string;
}

export interface TokenUsageRecord {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export type UsageEventKind = 'ai_step' | 'workflow_run' | 'conversion';

export interface UsageEvent {
  id: string;
  userId: string;
  kind: UsageEventKind;
  cost: number;
  workflowId?: string;
  workflowName?: string;
  tokensUsed?: TokenUsageRecord;
  createdAt: string;
}

export type UsagePeriod = '7d' | '30d' | 'all';

export interface DailyUsagePoint {
  dateKey: string;
  label: string;
  totalCredits: number;
  aiStepCredits: number;
  workflowRunCredits: number;
  conversionCredits: number;
  totalTokens: number;
}

export interface WorkflowUsageBreakdown {
  workflowId: string;
  workflowName: string;
  runs: number;
  totalCredits: number;
  totalTokens: number;
}

export interface UsageSummary {
  period: UsagePeriod;
  totalSpent: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalTokens: number;
  byKind: Record<UsageEventKind, number>;
  daily: DailyUsagePoint[];
  byWorkflow: WorkflowUsageBreakdown[];
  eventCount: number;
}

export interface DailyRefillStatus {
  enabled: boolean;
  targetCredits: number;
  refilledToday: boolean;
  creditsAddedToday: number;
  nextRefillAt: string;
  msUntilNextRefill: number;
  todayKey: string;
}

export interface SpendCreditsOptions {
  type?: Extract<CreditTransactionType, 'usage' | 'marketplace_purchase'>;
  relatedId?: string;
  usageKind?: UsageEventKind;
  workflowId?: string;
  workflowName?: string;
  tokensUsed?: TokenUsageRecord;
}

export interface AddCreditsOptions {
  type?: Extract<
    CreditTransactionType,
    'purchase' | 'refund' | 'bonus' | 'daily_refill' | 'marketplace_sale'
  >;
  relatedId?: string;
}

export interface SpendCreditsResult {
  ok: boolean;
  transaction?: CreditTransaction;
  usageEvent?: UsageEvent;
  balance: number;
  error?: string;
}

// ---------------------------------------------------------------------------
// In-memory demo storage (replace with Supabase `credit_transactions` and
// `usage_events` tables).
// ---------------------------------------------------------------------------
const transactionLedger: CreditTransaction[] = [];
const usageEvents: UsageEvent[] = [];

let activeUserId: string | null = null;
// Tracks simulated demo day offsets per user so users can preview daily refill.
const demoDayOffsetByUser = new Map<string, number>();
const listeners = new Set<() => void>();

function notifyListeners(): void {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Isolate listener errors so ledger updates always complete.
    }
  });
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function resolveUserId(explicitUserId?: string | null): string | null {
  if (explicitUserId !== undefined) return explicitUserId;
  return activeUserId;
}

function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getEffectiveTodayDate(userId?: string | null): Date {
  const d = new Date();
  const offset = userId ? demoDayOffsetByUser.get(userId) || 0 : 0;
  if (offset !== 0) {
    d.setDate(d.getDate() + offset);
  }
  return d;
}

/**
 * Subscribe to any change in the credit ledger or active user.
 * Returns an unsubscribe callback.
 */
export function subscribeCredits(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Tracks the currently authenticated user ID (or `null` for guest mode).
 */
export function setActiveCreditsUser(userId: string | null): void {
  if (activeUserId === userId) return;
  activeUserId = userId;
  notifyListeners();
}

export function getActiveCreditsUser(): string | null {
  return activeUserId;
}

/**
 * Grants the one-time welcome bonus of 50 credits as a `"bonus"` ledger entry.
 * Idempotent per `userId` so repeated logins or mounts never double-grant.
 *
 * SUPABASE REPLACEMENT:
 * Move this into a Supabase Auth trigger (`on auth.users insert`) or a
 * server-side RPC `grant_welcome_bonus(p_user_id uuid)` guarded by a unique
 * constraint on `(user_id, type)` for `type = 'bonus'`.
 */
export function ensureWelcomeBonus(userId: string): CreditTransaction | null {
  if (!userId) return null;

  const existingBonus = transactionLedger.find(
    (tx) => tx.userId === userId && tx.type === 'bonus' && tx.relatedId === 'welcome_bonus'
  );
  if (existingBonus) return null;

  const bonusTx: CreditTransaction = {
    id: generateId('tx'),
    userId,
    amount: WELCOME_BONUS_CREDITS,
    type: 'bonus',
    description: `Welcome bonus — ${WELCOME_BONUS_CREDITS} free starter credits (demo mode)`,
    relatedId: 'welcome_bonus',
    createdAt: new Date().toISOString(),
  };

  transactionLedger.push(bonusTx);
  notifyListeners();
  return bonusTx;
}

/**
 * Restores a signed-in user's free credit balance back up to `DAILY_REFILL_TARGET`
 * once per calendar day (appending a `"daily_refill"` ledger entry).
 * Purchased credits above `DAILY_REFILL_TARGET` are never reduced or overwritten.
 *
 * SUPABASE REPLACEMENT:
 * Implement as a server-side RPC `claim_daily_refill(p_user_id uuid)` (or a
 * scheduled Supabase Cron Edge Function) with a unique constraint on
 * `(user_id, related_id)` where `related_id = 'daily_refill_YYYY-MM-DD'`.
 */
export function ensureDailyRefill(
  userId: string,
  dateKeyOverride?: string
): CreditTransaction | null {
  if (!DAILY_REFILL_ENABLED || !userId) return null;

  const todayKey = dateKeyOverride || toDateKey(getEffectiveTodayDate(userId));
  const relatedKey = `daily_refill_${todayKey}`;

  const alreadyRefilled = transactionLedger.find(
    (tx) =>
      tx.userId === userId &&
      tx.type === 'daily_refill' &&
      tx.relatedId === relatedKey
  );
  if (alreadyRefilled) return null;

  const currentBalance = getBalance(userId);
  const topUpAmount = Math.max(0, DAILY_REFILL_TARGET - currentBalance);
  if (topUpAmount <= 0) return null;

  const refillTx: CreditTransaction = {
    id: generateId('tx'),
    userId,
    amount: topUpAmount,
    type: 'daily_refill',
    description: `Daily refill — restored +${topUpAmount} credits back to ${DAILY_REFILL_TARGET} (${todayKey}, demo)`,
    relatedId: relatedKey,
    createdAt: new Date().toISOString(),
  };

  transactionLedger.push(refillTx);
  notifyListeners();
  return refillTx;
}

/**
 * DEMO ONLY: Advances the simulated day counter by 1 day and runs the daily
 * refill check so users can preview how automatic daily restoration works
 * without waiting until midnight.
 */
export function simulateNextDayRefill(userId?: string | null): CreditTransaction | null {
  const uid = resolveUserId(userId);
  if (!uid) return null;

  const nextOffset = (demoDayOffsetByUser.get(uid) || 0) + 1;
  demoDayOffsetByUser.set(uid, nextOffset);
  const nextDayKey = toDateKey(getEffectiveTodayDate(uid));
  return ensureDailyRefill(uid, nextDayKey);
}

/**
 * Returns status and countdown information for today's daily refill.
 */
export function getDailyRefillStatus(userId?: string | null): DailyRefillStatus {
  const uid = resolveUserId(userId);
  const effectiveNow = getEffectiveTodayDate(uid);
  const todayKey = toDateKey(effectiveNow);
  const relatedKey = `daily_refill_${todayKey}`;

  const realNow = new Date();
  const nextMidnight = new Date(realNow);
  nextMidnight.setHours(24, 0, 0, 0);
  const msUntilNextRefill = Math.max(0, nextMidnight.getTime() - realNow.getTime());

  const refillTx = uid
    ? transactionLedger.find(
        (tx) =>
          tx.userId === uid &&
          tx.type === 'daily_refill' &&
          tx.relatedId === relatedKey
      )
    : undefined;

  return {
    enabled: DAILY_REFILL_ENABLED,
    targetCredits: DAILY_REFILL_TARGET,
    refilledToday: Boolean(refillTx),
    creditsAddedToday: refillTx?.amount ?? 0,
    nextRefillAt: nextMidnight.toISOString(),
    msUntilNextRefill,
    todayKey,
  };
}

/**
 * Returns the live credit balance STRICTLY computed by summing the ledger.
 * Returns 0 when signed out (guest mode).
 *
 * SUPABASE REPLACEMENT:
 * const { data, error } = await supabase
 *   .rpc('get_credit_balance', { p_user_id: uid });
 * // SQL: SELECT COALESCE(SUM(amount), 0) FROM credit_transactions WHERE user_id = p_user_id;
 */
export function getBalance(userId?: string | null): number {
  const uid = resolveUserId(userId);
  if (!uid) return 0;

  return transactionLedger.reduce((sum, tx) => {
    return tx.userId === uid ? sum + tx.amount : sum;
  }, 0);
}

/**
 * Returns all ledger transactions for the user, newest first.
 *
 * SUPABASE REPLACEMENT:
 * const { data, error } = await supabase
 *   .from('credit_transactions')
 *   .select('*')
 *   .eq('user_id', uid)
 *   .order('created_at', { ascending: false });
 */
export function getTransactions(userId?: string | null): CreditTransaction[] {
  const uid = resolveUserId(userId);
  if (!uid) return [];

  return transactionLedger
    .filter((tx) => tx.userId === uid)
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

/**
 * Returns raw usage events for the user, newest first.
 *
 * SUPABASE REPLACEMENT:
 * const { data, error } = await supabase
 *   .from('usage_events')
 *   .select('*')
 *   .eq('user_id', uid)
 *   .order('created_at', { ascending: false });
 */
export function getUsageEvents(userId?: string | null): UsageEvent[] {
  const uid = resolveUserId(userId);
  if (!uid) return [];

  return usageEvents
    .filter((ev) => ev.userId === uid)
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

/**
 * Spends credits by appending a negative transaction to the ledger.
 * Rejects cleanly when the derived balance is insufficient.
 *
 * IMPORTANT:
 * In production, `spendCredits` MUST run on the server atomically inside a
 * database transaction (checking `SUM(amount) >= p_amount` and inserting the
 * negative ledger entry + usage event together). Never trust the client.
 *
 * SUPABASE REPLACEMENT:
 * const { data, error } = await supabase.rpc('spend_credits', {
 *   p_amount: amount,
 *   p_reason: reason,
 *   p_type: options.type ?? 'usage',
 *   p_related_id: options.relatedId ?? null,
 *   p_usage_kind: options.usageKind ?? null,
 *   p_workflow_id: options.workflowId ?? null,
 *   p_input_tokens: options.tokensUsed?.inputTokens ?? null,
 *   p_output_tokens: options.tokensUsed?.outputTokens ?? null,
 * });
 */
export function spendCredits(
  amount: number,
  reason: string,
  options: SpendCreditsOptions = {},
  userId?: string | null
): SpendCreditsResult {
  const uid = resolveUserId(userId);
  if (!uid) {
    return {
      ok: false,
      balance: 0,
      error: 'Please sign in to get 50 free credits and run actions.',
    };
  }

  const normalizedAmount = Math.max(0, Math.round(amount));
  if (normalizedAmount === 0) {
    return { ok: true, balance: getBalance(uid) };
  }

  const currentBalance = getBalance(uid);
  if (currentBalance < normalizedAmount) {
    return {
      ok: false,
      balance: currentBalance,
      error: `Not enough credits. You need ${normalizedAmount} but have ${currentBalance}.`,
    };
  }

  const nowIso = new Date().toISOString();
  const tx: CreditTransaction = {
    id: generateId('tx'),
    userId: uid,
    amount: -normalizedAmount,
    type: options.type ?? 'usage',
    description: reason,
    relatedId: options.relatedId ?? options.workflowId,
    createdAt: nowIso,
  };
  transactionLedger.push(tx);

  let recordedEvent: UsageEvent | undefined;
  if (options.usageKind) {
    recordedEvent = {
      id: generateId('usage'),
      userId: uid,
      kind: options.usageKind,
      cost: normalizedAmount,
      workflowId: options.workflowId,
      workflowName: options.workflowName,
      tokensUsed: options.tokensUsed,
      createdAt: nowIso,
    };
    usageEvents.push(recordedEvent);
  }

  notifyListeners();

  return {
    ok: true,
    transaction: tx,
    usageEvent: recordedEvent,
    balance: getBalance(uid),
  };
}

/**
 * Adds credits by appending a positive transaction to the ledger.
 *
 * IMPORTANT:
 * In production, `addCredits` MUST run on the server atomically (for example,
 * triggered by a verified Stripe/payment-provider webhook or an admin refund
 * endpoint). Never trust the client to credit its own account.
 *
 * SUPABASE REPLACEMENT:
 * const { data, error } = await supabase.rpc('add_credits', {
 *   p_user_id: uid,
 *   p_amount: amount,
 *   p_reason: reason,
 *   p_type: options.type ?? 'purchase',
 *   p_related_id: options.relatedId ?? null,
 * });
 */
export function addCredits(
  amount: number,
  reason: string,
  options: AddCreditsOptions = {},
  userId?: string | null
): CreditTransaction {
  const uid = resolveUserId(userId);
  if (!uid) {
    throw new Error('Cannot add credits without a signed-in user.');
  }

  const normalizedAmount = Math.round(amount);
  if (normalizedAmount <= 0) {
    throw new Error('Credit additions must be a positive integer.');
  }

  const tx: CreditTransaction = {
    id: generateId('tx'),
    userId: uid,
    amount: normalizedAmount,
    type: options.type ?? 'purchase',
    description: reason,
    relatedId: options.relatedId,
    createdAt: new Date().toISOString(),
  };

  transactionLedger.push(tx);
  notifyListeners();
  return tx;
}

function formatDayLabel(date: Date): string {
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/**
 * Aggregates usage events (credits + input/output tokens) over the selected
 * time period for charts and per-workflow breakdowns.
 *
 * SUPABASE REPLACEMENT:
 * const { data, error } = await supabase
 *   .from('usage_events')
 *   .select('*')
 *   .eq('user_id', uid)
 *   .gte('created_at', cutoffIso);
 */
export function getUsageSummary(
  period: UsagePeriod = '7d',
  userId?: string | null
): UsageSummary {
  const uid = resolveUserId(userId);
  const now = new Date();
  const daysBack = period === '7d' ? 7 : period === '30d' ? 30 : 14;

  const cutoffMs =
    period === 'all' ? 0 : now.getTime() - daysBack * 24 * 60 * 60 * 1000;

  const events = uid
    ? usageEvents.filter(
        (ev) => ev.userId === uid && new Date(ev.createdAt).getTime() >= cutoffMs
      )
    : [];

  const byKind: Record<UsageEventKind, number> = {
    ai_step: 0,
    workflow_run: 0,
    conversion: 0,
  };

  let totalSpent = 0;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;

  const dailyBuckets = new Map<string, DailyUsagePoint>();
  const chartDays = period === '30d' ? 14 : 7;
  for (let i = chartDays - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = toDateKey(d);
    dailyBuckets.set(key, {
      dateKey: key,
      label: formatDayLabel(d),
      totalCredits: 0,
      aiStepCredits: 0,
      workflowRunCredits: 0,
      conversionCredits: 0,
      totalTokens: 0,
    });
  }

  const workflowMap = new Map<string, WorkflowUsageBreakdown>();

  for (const ev of events) {
    totalSpent += ev.cost;
    byKind[ev.kind] += ev.cost;
    const evInTokens = ev.tokensUsed?.inputTokens ?? 0;
    const evOutTokens = ev.tokensUsed?.outputTokens ?? 0;
    const evTotalTokens = ev.tokensUsed?.totalTokens ?? evInTokens + evOutTokens;
    totalInputTokens += evInTokens;
    totalOutputTokens += evOutTokens;

    const evDate = new Date(ev.createdAt);
    const dayKey = toDateKey(evDate);
    let bucket = dailyBuckets.get(dayKey);
    if (!bucket) {
      bucket = {
        dateKey: dayKey,
        label: formatDayLabel(evDate),
        totalCredits: 0,
        aiStepCredits: 0,
        workflowRunCredits: 0,
        conversionCredits: 0,
        totalTokens: 0,
      };
      if (period === 'all') {
        dailyBuckets.set(dayKey, bucket);
      }
    }
    if (dailyBuckets.has(dayKey)) {
      bucket.totalCredits += ev.cost;
      bucket.totalTokens += evTotalTokens;
      if (ev.kind === 'ai_step') bucket.aiStepCredits += ev.cost;
      if (ev.kind === 'workflow_run') bucket.workflowRunCredits += ev.cost;
      if (ev.kind === 'conversion') bucket.conversionCredits += ev.cost;
    }

    const wfId =
      ev.workflowId ||
      (ev.kind === 'conversion' ? 'conversions' : 'studio_tests');
    const wfName =
      ev.workflowName ||
      (ev.kind === 'conversion'
        ? 'Format conversions'
        : ev.kind === 'ai_step'
          ? 'Single AI step tests'
          : 'Untitled workflow');

    const existing = workflowMap.get(wfId);
    if (existing) {
      existing.runs += 1;
      existing.totalCredits += ev.cost;
      existing.totalTokens += evTotalTokens;
    } else {
      workflowMap.set(wfId, {
        workflowId: wfId,
        workflowName: wfName,
        runs: 1,
        totalCredits: ev.cost,
        totalTokens: evTotalTokens,
      });
    }
  }

  const daily = Array.from(dailyBuckets.values()).sort((a, b) =>
    a.dateKey.localeCompare(b.dateKey)
  );
  const byWorkflow = Array.from(workflowMap.values()).sort(
    (a, b) => b.totalCredits - a.totalCredits
  );

  return {
    period,
    totalSpent,
    totalInputTokens,
    totalOutputTokens,
    totalTokens: totalInputTokens + totalOutputTokens,
    byKind,
    daily,
    byWorkflow,
    eventCount: events.length,
  };
}
