import { DAILY_REFILL_ENABLED, DAILY_REFILL_TARGET } from './creditsConfig';
import { apiFetch } from '@/shared/platform/apiClient';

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

export interface SpendCreditsResult {
  ok: boolean;
  transaction?: CreditTransaction;
  usageEvent?: UsageEvent;
  balance: number;
  error?: string;
}

let activeUserId: string | null = null;
let cachedTransactions: CreditTransaction[] = [];
const usageEvents: UsageEvent[] = [];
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

function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function subscribeCredits(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setActiveCreditsUser(userId: string | null): void {
  if (activeUserId === userId) return;
  activeUserId = userId;
  cachedTransactions = [];
  notifyListeners();
  if (userId) void refreshCredits();
}

export function getActiveCreditsUser(): string | null {
  return activeUserId;
}

export async function refreshCredits(): Promise<void> {
  if (!activeUserId) return;
  const uid = activeUserId;
  try {
    // The balance read grants the welcome bonus and daily refill server side.
    const balanceRes = await apiFetch('/api/credits/balance');
    if (balanceRes.status === 401) {
      cachedTransactions = [];
      notifyListeners();
      return;
    }
    if (!balanceRes.ok) return;
    const txRes = await apiFetch('/api/credits/transactions?limit=100');
    if (!txRes.ok) return;
    const body = (await txRes.json()) as {
      transactions: Array<{
        id: string;
        amount: number;
        type: CreditTransactionType;
        description: string;
        relatedId: string | null;
        createdAt: string;
      }>;
    };
    if (activeUserId !== uid) return;
    cachedTransactions = body.transactions.map((tx) => ({
      id: tx.id,
      userId: uid,
      amount: tx.amount,
      type: tx.type,
      description: tx.description,
      relatedId: tx.relatedId ?? undefined,
      createdAt: tx.createdAt
    }));
    notifyListeners();
  } catch {
    // Api offline. Keep the last known cache.
  }
}

export function getBalance(userId?: string | null): number {
  const uid = userId ?? activeUserId;
  if (!uid || uid !== activeUserId) return 0;
  return cachedTransactions.reduce((sum, tx) => sum + tx.amount, 0);
}

export function getTransactions(userId?: string | null): CreditTransaction[] {
  const uid = userId ?? activeUserId;
  if (!uid || uid !== activeUserId) return [];
  return cachedTransactions
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function getUsageEvents(userId?: string | null): UsageEvent[] {
  const uid = userId ?? activeUserId;
  if (!uid) return [];
  return usageEvents
    .filter((ev) => ev.userId === uid)
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function spendCredits(
  amount: number,
  reason: string,
  options: SpendCreditsOptions = {}
): Promise<SpendCreditsResult> {
  const uid = activeUserId;
  if (!uid) {
    return {
      ok: false,
      balance: 0,
      error: 'Please sign in to get 50 free credits and run actions.'
    };
  }

  const normalizedAmount = Math.max(0, Math.round(amount));
  if (normalizedAmount === 0) {
    return { ok: true, balance: getBalance(uid) };
  }

  try {
    const res = await apiFetch('/api/credits/spend', {
      method: 'POST',
      body: JSON.stringify({
        amount: normalizedAmount,
        description: reason,
        idempotencyKey: crypto.randomUUID(),
        relatedId: options.relatedId ?? options.workflowId ?? null
      })
    });
    const body = (await res.json().catch(() => ({}))) as {
      balance?: number;
      error?: string;
      transaction?: {
        id: string;
        amount: number;
        type: CreditTransactionType;
        description: string;
        relatedId: string | null;
        createdAt: string;
      };
    };

    if (res.status === 402) {
      const balance = body.balance ?? getBalance(uid);
      return {
        ok: false,
        balance,
        error: `Not enough credits. You need ${normalizedAmount} but have ${balance}.`
      };
    }
    if (!res.ok || !body.transaction) {
      return {
        ok: false,
        balance: getBalance(uid),
        error: body.error || 'Could not spend credits. Sign in and try again.'
      };
    }

    const nowIso = new Date().toISOString();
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
        createdAt: nowIso
      };
      usageEvents.push(recordedEvent);
    }

    await refreshCredits();

    return {
      ok: true,
      transaction: {
        id: body.transaction.id,
        userId: uid,
        amount: body.transaction.amount,
        type: body.transaction.type,
        description: body.transaction.description,
        relatedId: body.transaction.relatedId ?? undefined,
        createdAt: body.transaction.createdAt
      },
      usageEvent: recordedEvent,
      balance: body.balance ?? getBalance(uid)
    };
  } catch {
    return {
      ok: false,
      balance: getBalance(uid),
      error: 'Could not reach the api. Is it running on port 8787?'
    };
  }
}

export function getDailyRefillStatus(userId?: string | null): DailyRefillStatus {
  const uid = userId ?? activeUserId;
  const todayKey = new Date().toISOString().slice(0, 10);
  const nextMidnight = new Date();
  nextMidnight.setUTCHours(24, 0, 0, 0);

  const refillTx =
    uid && uid === activeUserId
      ? cachedTransactions.find(
          (tx) => tx.type === 'daily_refill' && tx.createdAt.slice(0, 10) === todayKey
        )
      : undefined;

  return {
    enabled: DAILY_REFILL_ENABLED,
    targetCredits: DAILY_REFILL_TARGET,
    refilledToday: Boolean(refillTx),
    creditsAddedToday: refillTx?.amount ?? 0,
    nextRefillAt: nextMidnight.toISOString(),
    msUntilNextRefill: Math.max(0, nextMidnight.getTime() - Date.now()),
    todayKey
  };
}

function formatDayLabel(date: Date): string {
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function getUsageSummary(period: UsagePeriod = '7d', userId?: string | null): UsageSummary {
  const uid = userId ?? activeUserId;
  const now = new Date();
  const daysBack = period === '7d' ? 7 : period === '30d' ? 30 : 14;

  const cutoffMs =
    period === 'all' ? 0 : now.getTime() - daysBack * 24 * 60 * 60 * 1000;

  const events = uid
    ? usageEvents.filter((ev) => ev.userId === uid && new Date(ev.createdAt).getTime() >= cutoffMs)
    : [];

  const byKind: Record<UsageEventKind, number> = {
    ai_step: 0,
    workflow_run: 0,
    conversion: 0
  };

  let totalSpent = 0;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalTokens = 0;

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
      totalTokens: 0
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
    totalTokens += evTotalTokens;

    const evDate = new Date(ev.createdAt);
    const dayKey = toDateKey(evDate);
    let bucket = dailyBuckets.get(dayKey);
    if (!bucket) {
      bucket = {
        dateKey: dayKey,
        label: formatDayLabel(evDate),
        totalCredits: ev.cost,
        aiStepCredits: 0,
        workflowRunCredits: 0,
        conversionCredits: 0,
        totalTokens: 0
      };
      dailyBuckets.set(dayKey, bucket);
    } else {
      bucket.totalCredits += ev.cost;
    }
    if (ev.kind === 'ai_step') bucket.aiStepCredits += ev.cost;
    if (ev.kind === 'workflow_run') bucket.workflowRunCredits += ev.cost;
    if (ev.kind === 'conversion') bucket.conversionCredits += ev.cost;
    bucket.totalTokens += evTotalTokens;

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
        totalTokens: evTotalTokens
      });
    }
  }

  const daily = Array.from(dailyBuckets.values()).sort((a, b) =>
    a.dateKey.localeCompare(b.dateKey)
  );

  return {
    period,
    totalSpent,
    totalInputTokens,
    totalOutputTokens,
    totalTokens,
    byKind,
    daily,
    byWorkflow: Array.from(workflowMap.values()).sort((a, b) => b.totalCredits - a.totalCredits),
    eventCount: events.length
  };
}
