import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Coins,
  History,
  LogIn,
  Search,
  Sparkles,
  Workflow,
  RefreshCw,
  ShoppingBag,
  Gift,
  CalendarClock
} from 'lucide-react';
import {
  CREDIT_COSTS,
  DAILY_REFILL_TARGET,
  LOW_BALANCE_THRESHOLD,
  TOKEN_PRICING,
  WELCOME_BONUS_CREDITS
} from '../../config/creditsConfig';
import {
  CreditTransactionType,
  UsagePeriod,
  getBalance,
  getDailyRefillStatus,
  getTransactions,
  getUsageSummary,
  simulateNextDayRefill,
  subscribeCredits
} from '../../services/creditsService';

interface CreditsWalletPageProps {
  isGuestMode: boolean;
  onOpenAuthModal: () => void;
  onOpenBuyCredits: () => void;
  onNavigateSection?: (section: string) => void;
}

const TX_TYPE_META: Record<
  CreditTransactionType,
  { label: string; className: string; icon: React.ComponentType<{ className?: string }> }
> = {
  bonus: {
    label: 'Bonus',
    className:
      'bg-[#eef8f5] text-[#1f7a67] border-[#bfe2d8] dark:bg-[#142b25] dark:text-[#5cc9b0] dark:border-[#245246]',
    icon: Gift,
  },
  daily_refill: {
    label: 'Daily Refill',
    className:
      'bg-[#eef8f5] text-[#1f7a67] border-[#bfe2d8] dark:bg-[#142b25] dark:text-[#5cc9b0] dark:border-[#245246]',
    icon: CalendarClock,
  },
  purchase: {
    label: 'Purchase',
    className:
      'bg-[#eef3ec] text-[#3d523c] border-[#d2dfd0] dark:bg-[#1f2c1e] dark:text-[#86b37e] dark:border-[#2e402c]',
    icon: ShoppingBag,
  },
  usage: {
    label: 'Usage',
    className:
      'bg-[#fbf3f5] text-[#852137] border-[#ebd7dc] dark:bg-[#351821] dark:text-[#f092a8] dark:border-[#542131]',
    icon: ArrowUpRight,
  },
  refund: {
    label: 'Refund',
    className:
      'bg-[#fdf6ec] text-[#9b5514] border-[#edd5b4] dark:bg-[#2b2012] dark:text-[#eab05c] dark:border-[#523b1c]',
    icon: RefreshCw,
  },
  marketplace_sale: {
    label: 'Marketplace Sale',
    className:
      'bg-[#eef8f5] text-[#1f7a67] border-[#bfe2d8] dark:bg-[#142b25] dark:text-[#5cc9b0] dark:border-[#245246]',
    icon: ArrowDownLeft,
  },
  marketplace_purchase: {
    label: 'Marketplace Buy',
    className:
      'bg-[#fbf3f5] text-[#852137] border-[#ebd7dc] dark:bg-[#351821] dark:text-[#f092a8] dark:border-[#542131]',
    icon: ShoppingBag,
  },
};

const FILTER_OPTIONS: Array<{ value: 'all' | CreditTransactionType; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'daily_refill', label: 'Daily Refill' },
  { value: 'bonus', label: 'Bonus' },
  { value: 'purchase', label: 'Purchase' },
  { value: 'usage', label: 'Usage' },
  { value: 'refund', label: 'Refund' },
  { value: 'marketplace_sale', label: 'Sales' },
  { value: 'marketplace_purchase', label: 'Marketplace' },
];

export const CreditsWalletPage: React.FC<CreditsWalletPageProps> = ({
  isGuestMode,
  onOpenAuthModal,
  onOpenBuyCredits,
  onNavigateSection
}) => {
  const [activeTab, setActiveTab] = useState<'usage' | 'history'>('usage');
  const [period, setPeriod] = useState<UsagePeriod>('7d');
  const [typeFilter, setTypeFilter] = useState<'all' | CreditTransactionType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    return subscribeCredits(() => setTick((t) => t + 1));
  }, []);

  // Derived strictly from the transaction ledger via creditsService
  const balance = useMemo(() => getBalance(), [tick]);
  const transactions = useMemo(() => getTransactions(), [tick]);
  const usageSummary = useMemo(() => getUsageSummary(period), [period, tick]);
  const refillStatus = useMemo(() => getDailyRefillStatus(), [tick]);
  const [refillNotice, setRefillNotice] = useState<string | null>(null);

  const refillCountdown = useMemo(() => {
    const totalMinutes = Math.floor(refillStatus.msUntilNextRefill / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    return `${hours}h ${mins}m`;
  }, [refillStatus.msUntilNextRefill]);

  const handleSimulateNextDay = () => {
    const tx = simulateNextDayRefill();
    if (tx) {
      setRefillNotice(`Simulated new day: +${tx.amount} credits restored to ${DAILY_REFILL_TARGET} (demo).`);
    } else if (balance >= DAILY_REFILL_TARGET) {
      setRefillNotice(`Already at or above ${DAILY_REFILL_TARGET} credits — purchased credits are kept.`);
    } else {
      setRefillNotice('No refill needed right now.');
    }
    window.setTimeout(() => setRefillNotice(null), 4000);
  };

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (q) {
        const hay = `${tx.description} ${tx.type} ${tx.relatedId || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, typeFilter, searchQuery]);

  const maxDailyCredits = useMemo(
    () => Math.max(4, ...usageSummary.daily.map((d) => d.totalCredits)),
    [usageSummary.daily]
  );

  const isLowBalance = !isGuestMode && balance < LOW_BALANCE_THRESHOLD;

  return (
    <div className="space-y-5 pb-10 arvify-section-enter">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-[#191c18] dark:text-[#f0f5ef] tracking-tight">
              Credits &amp; Billing
            </h1>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#fdf4eb] dark:bg-[#2d2115] text-[#9b5514] dark:text-[#eab05c] border border-[#edd5b4] dark:border-[#523b1c]">
              Demo mode
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#50584b] dark:text-[#a3b2a0]">
            Track credits derived from your transaction ledger. Demo mode uses in-memory storage until live billing connects.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenBuyCredits}
          className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#852137] hover:bg-[#6f192c] text-white text-xs font-bold shadow-burgundy-cta transition-colors inline-flex items-center justify-center gap-1.5 shrink-0"
        >
          <Coins className="w-4 h-4" />
          <span>Buy credits</span>
        </button>
      </div>

      {/* Guest Welcome Bonus Prompt */}
      {isGuestMode && (
        <div className="p-4 sm:p-5 rounded-2xl bg-[#fbf3f5] dark:bg-[#2a171d] border border-[#e8c0cc] dark:border-[#542131] shadow-warm-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#351821] border border-[#e8c0cc] dark:border-[#5f2937] flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5 text-[#852137] dark:text-[#f092a8]" />
            </div>
            <div className="space-y-0.5">
              <h2 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                Sign in to get {WELCOME_BONUS_CREDITS} free credits
              </h2>
              <p className="text-xs text-[#50584b] dark:text-[#c7b3b9]">
                New signed-in accounts automatically receive a {WELCOME_BONUS_CREDITS}-credit welcome bonus recorded in your ledger.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#852137] hover:bg-[#6f192c] text-white text-xs font-bold shadow-burgundy-cta inline-flex items-center justify-center gap-1.5 shrink-0"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign in</span>
          </button>
        </div>
      )}

      {/* Low Balance Warning */}
      {isLowBalance && (
        <div className="p-3.5 sm:p-4 rounded-2xl bg-[#fdf6ec] dark:bg-[#2b2012] border border-[#edd5b4] dark:border-[#523b1c] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-[#7c4512] dark:text-[#f0c789]">
            <AlertTriangle className="w-4 h-4 text-[#b4691e] dark:text-[#eab05c] shrink-0" />
            <span>
              <strong>Low balance:</strong> You have fewer than {LOW_BALANCE_THRESHOLD} credits left ({balance} remaining). Top up so workflow and AI tests don&apos;t pause.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenBuyCredits}
            className="w-full sm:w-auto px-3 py-1.5 rounded-xl bg-[#b4691e] hover:bg-[#995717] text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Top up now
          </button>
        </div>
      )}

      {/* Prominent Balance Hero Card + Pricing Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white dark:bg-[#182018] border border-[#e5dcd0] dark:border-[#2a3829] rounded-2xl p-5 sm:p-6 shadow-warm-md flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#677264] dark:text-[#8fa08d]">
              Available Balance (Ledger Total)
            </span>
            <div className="flex items-baseline gap-2.5">
              <span className="text-4xl sm:text-5xl font-extrabold text-[#191c18] dark:text-[#f0f5ef] tabular-nums tracking-tight">
                {balance.toLocaleString()}
              </span>
              <span className="text-sm font-semibold text-[#50584b] dark:text-[#a3b2a0]">
                credits
              </span>
            </div>
            <p className="text-xs text-[#6d7768] dark:text-[#8fa08d]">
              Computed from {transactions.length} ledger {transactions.length === 1 ? 'entry' : 'entries'} · Never edited directly
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenBuyCredits}
              className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-bold shadow-olive-cta transition-colors inline-flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Add credits (demo)</span>
            </button>
          </div>
        </div>

        {/* Unit Pricing Card (Token-based AI pricing) */}
        <div className="bg-[#faf7f2] dark:bg-[#151c15] border border-[#e5dcd0] dark:border-[#2a3829] rounded-2xl p-5 shadow-warm-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#677264] dark:text-[#8fa08d]">
              Token-Based Rates
            </span>
            <span className="text-[10px] font-semibold text-[#3d523c] dark:text-[#86b37e]">
              Claude-style
            </span>
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#50584b] dark:text-[#a3b2a0]">AI input tokens</span>
              <span className="font-bold text-[#191c18] dark:text-[#f0f5ef] tabular-nums">
                {TOKEN_PRICING.inputCreditsPer1kTokens} cr / 1k
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#50584b] dark:text-[#a3b2a0]">AI output tokens</span>
              <span className="font-bold text-[#852137] dark:text-[#f092a8] tabular-nums">
                {TOKEN_PRICING.outputCreditsPer1kTokens} cr / 1k
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#50584b] dark:text-[#a3b2a0]">Workflow run</span>
              <span className="font-bold text-[#191c18] dark:text-[#f0f5ef] tabular-nums">
                {CREDIT_COSTS.workflow_run} credit
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#50584b] dark:text-[#a3b2a0]">Format conversion</span>
              <span className="font-bold text-[#191c18] dark:text-[#f0f5ef] tabular-nums">
                {CREDIT_COSTS.conversion} credits
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Daily Refill Status Strip */}
      {!isGuestMode && refillStatus.enabled && (
        <div className="p-3.5 sm:p-4 rounded-2xl bg-[#eef8f5] dark:bg-[#142420] border border-[#bfe2d8] dark:border-[#244a40] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 text-xs text-[#195e4f] dark:text-[#8fdac7]">
            <CalendarClock className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" />
            <div className="space-y-0.5">
              <div>
                <strong>Daily free refill active:</strong> Restores up to{' '}
                <strong>{refillStatus.targetCredits} credits</strong> every new day (next reset in{' '}
                <span className="font-mono">{refillCountdown}</span>). Purchased credits above {refillStatus.targetCredits} are never removed.
              </div>
              {refillNotice && (
                <div className="text-[11px] font-semibold text-[#1f7a67] dark:text-[#5cc9b0]">
                  {refillNotice}
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={handleSimulateNextDay}
            className="w-full sm:w-auto px-3 py-1.5 rounded-xl bg-white dark:bg-[#1d342e] hover:bg-[#e1f3ee] dark:hover:bg-[#24423a] text-[#1f7a67] dark:text-[#7ee0c8] border border-[#bfe2d8] dark:border-[#2f5d50] text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
            title="Preview how credits restore when a new day starts (demo mode)"
          >
            Simulate next day (demo)
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#e5dcd0] dark:border-[#243023]">
        <button
          type="button"
          onClick={() => setActiveTab('usage')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold border-b-2 transition-colors ${
            activeTab === 'usage'
              ? 'border-[#852137] text-[#852137] dark:border-[#f092a8] dark:text-[#f092a8]'
              : 'border-transparent text-[#50584b] dark:text-[#a3b2a0] hover:text-[#191c18] dark:hover:text-white'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5" />
          <span>Usage</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold border-b-2 transition-colors ${
            activeTab === 'history'
              ? 'border-[#852137] text-[#852137] dark:border-[#f092a8] dark:text-[#f092a8]'
              : 'border-transparent text-[#50584b] dark:text-[#a3b2a0] hover:text-[#191c18] dark:hover:text-white'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>History</span>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-[#ece6dc] dark:bg-[#232f22] text-[#4d574a] dark:text-[#a3b2a0]">
            {transactions.length}
          </span>
        </button>
      </div>

      {/* USAGE TAB */}
      {activeTab === 'usage' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-[#50584b] dark:text-[#a3b2a0]">
              Total used:{' '}
              <strong className="text-[#191c18] dark:text-[#f0f5ef] tabular-nums">
                {usageSummary.totalSpent.toLocaleString()} credits
              </strong>{' '}
              across {usageSummary.eventCount}{' '}
              {usageSummary.eventCount === 1 ? 'event' : 'events'}
              {usageSummary.totalTokens > 0 && (
                <>
                  {' '}·{' '}
                  <span className="font-mono text-[11px] tabular-nums">
                    {usageSummary.totalInputTokens.toLocaleString()} in /{' '}
                    {usageSummary.totalOutputTokens.toLocaleString()} out tokens
                  </span>
                </>
              )}
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#f4efe7] dark:bg-[#1a221a] border border-[#e2d8cb] dark:border-[#2a3829]">
              {(['7d', '30d', 'all'] as UsagePeriod[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                    period === p
                      ? 'bg-white dark:bg-[#263425] text-[#191c18] dark:text-[#f0f5ef] shadow-warm-sm'
                      : 'text-[#50584b] dark:text-[#a3b2a0] hover:text-[#191c18] dark:hover:text-white'
                  }`}
                >
                  {p === '7d' ? '7 days' : p === '30d' ? '30 days' : 'All'}
                </button>
              ))}
            </div>
          </div>

          {/* Summary Breakdown Mini Cards */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="bg-white dark:bg-[#182018] border border-[#e5dcd0] dark:border-[#2a3829] rounded-xl p-3 sm:p-4">
              <div className="text-[10px] sm:text-[11px] font-semibold text-[#677264] dark:text-[#8fa08d]">
                Workflow runs
              </div>
              <div className="text-lg sm:text-xl font-bold text-[#191c18] dark:text-[#f0f5ef] tabular-nums mt-0.5">
                {usageSummary.byKind.workflow_run}
              </div>
            </div>
            <div className="bg-white dark:bg-[#182018] border border-[#e5dcd0] dark:border-[#2a3829] rounded-xl p-3 sm:p-4">
              <div className="text-[10px] sm:text-[11px] font-semibold text-[#677264] dark:text-[#8fa08d]">
                AI steps
              </div>
              <div className="text-lg sm:text-xl font-bold text-[#852137] dark:text-[#f092a8] tabular-nums mt-0.5">
                {usageSummary.byKind.ai_step}
              </div>
            </div>
            <div className="bg-white dark:bg-[#182018] border border-[#e5dcd0] dark:border-[#2a3829] rounded-xl p-3 sm:p-4">
              <div className="text-[10px] sm:text-[11px] font-semibold text-[#677264] dark:text-[#8fa08d]">
                Conversions
              </div>
              <div className="text-lg sm:text-xl font-bold text-[#3d523c] dark:text-[#86b37e] tabular-nums mt-0.5">
                {usageSummary.byKind.conversion}
              </div>
            </div>
          </div>

          {/* Daily Credits Bar Chart (Responsive pure CSS/SVG) */}
          <div className="bg-white dark:bg-[#182018] border border-[#e5dcd0] dark:border-[#2a3829] rounded-2xl p-4 sm:p-5 shadow-warm-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                Credits used per day
              </h3>
              <span className="text-[11px] text-[#6d7768] dark:text-[#8fa08d]">
                Peak: {Math.max(0, ...usageSummary.daily.map((d) => d.totalCredits))} cr
              </span>
            </div>

            <div className="overflow-x-auto pb-1">
              <div className="min-w-[280px] h-44 flex items-end justify-between gap-1.5 sm:gap-2.5 pt-6 px-1 border-b border-[#ece4da] dark:border-[#263325]">
                {usageSummary.daily.map((day) => {
                  const pct =
                    day.totalCredits > 0
                      ? Math.max(8, Math.round((day.totalCredits / maxDailyCredits) * 100))
                      : 0;
                  return (
                    <div
                      key={day.dateKey}
                      className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group"
                      title={`${day.label}: ${day.totalCredits} credits`}
                    >
                      <span className="text-[10px] font-mono tabular-nums text-[#6d7768] dark:text-[#8fa08d]">
                        {day.totalCredits > 0 ? day.totalCredits : ''}
                      </span>
                      <div className="w-full max-w-[36px] flex-1 flex items-end">
                        <div
                          className={`w-full rounded-t-lg transition-all ${
                            day.totalCredits > 0
                              ? 'bg-[#852137] dark:bg-[#c94b68] group-hover:bg-[#6f192c] dark:group-hover:bg-[#e26c87]'
                              : 'bg-[#efe9df] dark:bg-[#222d21]'
                          }`}
                          style={{ height: day.totalCredits > 0 ? `${pct}%` : '4px' }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="min-w-[280px] flex items-center justify-between gap-1.5 sm:gap-2.5 px-1 pt-2">
                {usageSummary.daily.map((day) => (
                  <span
                    key={`${day.dateKey}-lbl`}
                    className="flex-1 text-center text-[9px] sm:text-[10px] text-[#6d7768] dark:text-[#8fa08d] truncate"
                  >
                    {day.label}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Breakdown by Workflow */}
          <div className="bg-white dark:bg-[#182018] border border-[#e5dcd0] dark:border-[#2a3829] rounded-2xl p-4 sm:p-5 shadow-warm-sm space-y-3">
            <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
              Usage by workflow
            </h3>

            {usageSummary.byWorkflow.length === 0 ? (
              <div className="py-8 text-center space-y-2.5">
                <Workflow className="w-7 h-7 mx-auto text-[#a8b4a5] dark:text-[#4d5c4b]" />
                <p className="text-xs text-[#6d7768] dark:text-[#8fa08d]">
                  No usage recorded yet. Test a workflow or AI step in Automation Studio to see your breakdown here.
                </p>
                {onNavigateSection && (
                  <button
                    type="button"
                    onClick={() => onNavigateSection('automation')}
                    className="px-3.5 py-1.5 rounded-xl bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-semibold transition-colors"
                  >
                    Open Workflow Studio
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                {usageSummary.byWorkflow.map((wf) => {
                  const share =
                    usageSummary.totalSpent > 0
                      ? Math.max(4, Math.round((wf.totalCredits / usageSummary.totalSpent) * 100))
                      : 0;
                  return (
                    <div
                      key={wf.workflowId}
                      className="p-3 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#ece4da] dark:border-[#243023] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#191c18] dark:text-[#f0f5ef] truncate">
                          {wf.workflowName}
                        </span>
                        <span className="font-mono font-bold text-[#852137] dark:text-[#f092a8] shrink-0 tabular-nums">
                          {wf.totalCredits} cr
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#e8e0d4] dark:bg-[#232f22] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#3d523c] dark:bg-[#7da575]"
                          style={{ width: `${share}%` }}
                        />
                      </div>
                      <div className="text-[10px] text-[#6d7768] dark:text-[#8fa08d]">
                        {wf.runs} {wf.runs === 1 ? 'action' : 'actions'}
                        {wf.totalTokens > 0 ? ` · ${wf.totalTokens.toLocaleString()} tokens` : ''} · {share}% of period usage
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* HISTORY TAB */}
      {activeTab === 'history' && (
        <div className="space-y-4">
          {/* Search + Type Filter Chips */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-[#6d7768] dark:text-[#8fa08d] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ledger description..."
                className="w-full bg-white dark:bg-[#182018] border border-[#e2d8cb] dark:border-[#2a3829] rounded-xl pl-8 pr-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c]"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              {FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setTypeFilter(opt.value)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap border transition-colors ${
                    typeFilter === opt.value
                      ? 'bg-[#3d523c] text-white border-[#3d523c]'
                      : 'bg-white dark:bg-[#182018] text-[#50584b] dark:text-[#a3b2a0] border-[#e2d8cb] dark:border-[#2a3829] hover:border-[#3d523c]/50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Ledger List */}
          <div className="bg-white dark:bg-[#182018] border border-[#e5dcd0] dark:border-[#2a3829] rounded-2xl shadow-warm-sm overflow-hidden">
            {filteredTransactions.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <Coins className="w-7 h-7 mx-auto text-[#a8b4a5] dark:text-[#4d5c4b]" />
                <p className="text-xs text-[#6d7768] dark:text-[#8fa08d]">
                  {isGuestMode
                    ? 'Sign in to get 50 free credits and view your ledger history.'
                    : 'No ledger entries match your current filter.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#ece4da] dark:divide-[#243023]">
                {filteredTransactions.map((tx) => {
                  const meta = TX_TYPE_META[tx.type];
                  const Icon = meta.icon;
                  const isPositive = tx.amount >= 0;
                  return (
                    <div
                      key={tx.id}
                      className="p-3.5 sm:px-5 sm:py-3.5 flex items-start sm:items-center justify-between gap-3 hover:bg-[#faf7f2]/70 dark:hover:bg-[#1c261c]/70 transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${meta.className}`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-semibold text-[#191c18] dark:text-[#f0f5ef] break-words">
                              {tx.description}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#6d7768] dark:text-[#8fa08d]">
                            <span
                              className={`font-semibold px-1.5 py-0.5 rounded-md border ${meta.className}`}
                            >
                              {meta.label}
                            </span>
                            <span className="tabular-nums">
                              {new Date(tx.createdAt).toLocaleString()}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span
                          className={`text-sm font-mono font-bold tabular-nums ${
                            isPositive
                              ? 'text-[#1f7a67] dark:text-[#5cc9b0]'
                              : 'text-[#852137] dark:text-[#f092a8]'
                          }`}
                        >
                          {isPositive ? `+${tx.amount}` : tx.amount}
                        </span>
                        <div className="text-[10px] text-[#6d7768] dark:text-[#8fa08d]">
                          credits
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
