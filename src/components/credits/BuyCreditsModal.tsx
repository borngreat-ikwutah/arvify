import React, { useState } from 'react';
import {
  Check,
  Coins,
  CreditCard,
  ShieldCheck,
  Sparkles,
  X,
  LogIn
} from 'lucide-react';
import { CREDIT_PACKS, CreditPack } from '../../config/creditsConfig';
import { addCredits } from '../../services/creditsService';

interface BuyCreditsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isGuestMode?: boolean;
  currentBalance: number;
  onOpenAuthModal?: () => void;
  onPurchased?: (pack: CreditPack, newBalanceAfterTx: number) => void;
}

/**
 * ============================================================================
 * Mock Checkout / Buy Credits Modal (Demo Mode)
 * ============================================================================
 *
 * FUTURE PAYMENT PROVIDER WEBHOOK FLOW:
 * When real billing (e.g., Stripe Checkout or Lemon Squeezy) is enabled:
 *   1. The client calls a server route (`POST /api/billing/checkout`) with the
 *      chosen `packId` (never the price or credit amount).
 *   2. The server looks up the authoritative pack price/credits, creates a
 *      checkout session, and returns the redirect URL.
 *   3. After the user pays, the payment provider sends a signed webhook
 *      (`POST /api/webhooks/payments`, e.g. `checkout.session.completed`).
 *   4. The webhook handler verifies the HMAC signature, checks idempotency on
 *      the provider event ID so a replay cannot double-credit, and calls
 *      `addCredits(pack.credits, ..., { type: 'purchase', relatedId: event.id })`
 *      atomically on the SERVER via a Supabase RPC / database transaction.
 *   5. The client never calls `addCredits` directly in production.
 * ============================================================================
 */
export const BuyCreditsModal: React.FC<BuyCreditsModalProps> = ({
  isOpen,
  onClose,
  isGuestMode = false,
  currentBalance,
  onOpenAuthModal,
  onPurchased
}) => {
  const [selectedPackId, setSelectedPackId] = useState<CreditPack['id']>('builder');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const selectedPack =
    CREDIT_PACKS.find((p) => p.id === selectedPackId) ?? CREDIT_PACKS[1];

  const handleMockCheckout = async () => {
    setErrorMessage(null);
    if (isGuestMode) {
      onClose();
      onOpenAuthModal?.();
      return;
    }

    setIsProcessing(true);
    try {
      // Short simulated checkout delay so the demo interaction feels clear.
      await new Promise((resolve) => setTimeout(resolve, 450));
      addCredits(
        selectedPack.credits,
        `Purchased ${selectedPack.name} pack — ${selectedPack.credits.toLocaleString()} credits (demo)`,
        {
          type: 'purchase',
          relatedId: `demo_${selectedPack.id}_${Date.now()}`,
        }
      );
      const nextBalance = currentBalance + selectedPack.credits;
      onPurchased?.(selectedPack, nextBalance);
      onClose();
    } catch (err: any) {
      setErrorMessage(
        err?.message || 'Could not complete demo checkout. Please try again.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="buy-credits-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto bg-[#fbf9f6] dark:bg-[#151c15] border border-[#e5dcd0] dark:border-[#2a3829] rounded-2xl shadow-warm-xl p-4 sm:p-6 space-y-5 arvify-section-enter"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-[#f4ecef] dark:bg-[#351821] border border-[#e8c0cc] dark:border-[#542131] flex items-center justify-center shrink-0">
                <Coins className="w-4 h-4 text-[#852137] dark:text-[#f092a8]" />
              </span>
              <h2
                id="buy-credits-title"
                className="text-base sm:text-lg font-bold text-[#191c18] dark:text-[#f0f5ef]"
              >
                Buy Credits
              </h2>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#fdf4eb] dark:bg-[#2d2115] text-[#9b5514] dark:text-[#eab05c] border border-[#edd5b4] dark:border-[#523b1c]">
                Payments coming soon (demo mode)
              </span>
            </div>
            <p className="text-xs text-[#50584b] dark:text-[#a3b2a0]">
              Select a credit pack to preview checkout. No real card is charged in demo mode — credits are added straight to your ledger labeled <span className="font-semibold">demo</span>.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6d7768] hover:text-[#191c18] dark:text-[#8a9987] dark:hover:text-white hover:bg-[#ece6dc] dark:hover:bg-[#202b1f] transition-colors shrink-0"
            aria-label="Close Buy Credits modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isGuestMode && (
          <div className="p-3.5 rounded-xl bg-[#fdf6ec] dark:bg-[#2b2012] border border-[#edd5b4] dark:border-[#523b1c] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[#7c4512] dark:text-[#f0c789]">
              <strong>Sign in to get 50 free credits.</strong> Demo purchases are tied to your signed-in account ledger.
            </div>
            {onOpenAuthModal && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuthModal();
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#852137] hover:bg-[#6f192c] text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign in</span>
              </button>
            )}
          </div>
        )}

        {/* Pack Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {CREDIT_PACKS.map((pack) => {
            const isSelected = pack.id === selectedPack.id;
            return (
              <button
                key={pack.id}
                type="button"
                onClick={() => setSelectedPackId(pack.id)}
                className={`relative text-left p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'bg-white dark:bg-[#1e291d] border-[#852137] dark:border-[#e28ea0] ring-2 ring-[#852137]/15 shadow-warm-md'
                    : 'bg-white/80 dark:bg-[#182018] border-[#e2d8cb] dark:border-[#2a3829] hover:border-[#3d523c]/50 shadow-warm-sm'
                }`}
              >
                {pack.popular && (
                  <span className="absolute -top-2.5 left-4 inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#3d523c] text-white shadow-warm-sm">
                    <Sparkles className="w-2.5 h-2.5" />
                    Most popular
                  </span>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                      {pack.name}
                    </span>
                    <span
                      className={`w-4.5 h-4.5 rounded-full border flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-[#852137] border-[#852137] text-white'
                          : 'border-[#c8bfb2] dark:border-[#3b4b3a]'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3" />}
                    </span>
                  </div>

                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-extrabold text-[#852137] dark:text-[#f092a8] tabular-nums">
                      {pack.credits.toLocaleString()}
                    </span>
                    <span className="text-xs font-medium text-[#50584b] dark:text-[#a3b2a0]">
                      credits
                    </span>
                  </div>

                  <p className="text-[11px] text-[#50584b] dark:text-[#a3b2a0] leading-relaxed">
                    {pack.tagline}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-[#ece4da] dark:border-[#263325] flex items-baseline justify-between gap-2">
                  <span className="text-base font-bold text-[#191c18] dark:text-[#f0f5ef] tabular-nums">
                    {pack.priceLabel}
                  </span>
                  <span className="text-[10px] font-medium text-[#6d7768] dark:text-[#8fa08d]">
                    {pack.perThousandLabel}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Mock Checkout Summary */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-[#f4efe7] dark:bg-[#1a241a] border border-[#e2d8cb] dark:border-[#2a3829] space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#50584b] dark:text-[#a3b2a0] flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5" />
              Selected pack (placeholder price)
            </span>
            <span className="font-bold text-[#191c18] dark:text-[#f0f5ef] tabular-nums">
              {selectedPack.name} · {selectedPack.priceLabel}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#50584b] dark:text-[#a3b2a0]">Balance after demo purchase</span>
            <span className="font-bold text-[#3d523c] dark:text-[#86b37e] tabular-nums">
              {isGuestMode
                ? `${selectedPack.credits.toLocaleString()} credits (after sign in)`
                : `${currentBalance.toLocaleString()} → ${(currentBalance + selectedPack.credits).toLocaleString()} credits`}
            </span>
          </div>
          <div className="pt-1.5 flex items-center gap-1.5 text-[10px] text-[#6d7768] dark:text-[#8fa08d]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#86b37e] shrink-0" />
            <span>Demo mode only — payments coming soon. No billing details collected.</span>
          </div>
        </div>

        {errorMessage && (
          <div className="p-2.5 rounded-xl bg-[#fbf3f5] dark:bg-[#351821] border border-[#e2b0bc] dark:border-[#5f2937] text-[#852137] dark:text-[#f092a8] text-xs font-medium">
            {errorMessage}
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 pt-2 border-t border-[#e5dcd0] dark:border-[#243023]">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#ece6dc] dark:bg-[#222d22] hover:bg-[#e1d8cb] dark:hover:bg-[#2a382a] text-[#2d332a] dark:text-[#d8e3d6] text-xs font-semibold transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isProcessing}
            onClick={handleMockCheckout}
            className="w-full sm:w-auto px-5 py-2 rounded-xl bg-[#852137] hover:bg-[#6f192c] disabled:opacity-60 text-white text-xs font-bold shadow-burgundy-cta transition-colors inline-flex items-center justify-center gap-1.5"
          >
            <Coins className="w-3.5 h-3.5" />
            <span>
              {isGuestMode
                ? 'Sign in to get 50 free credits'
                : isProcessing
                  ? 'Adding demo credits...'
                  : `Complete demo checkout (+${selectedPack.credits.toLocaleString()})`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
