import React from 'react';
import { AlertTriangle, Coins, LogIn, X } from 'lucide-react';

interface InsufficientCreditsModalProps {
  isOpen: boolean;
  requiredCredits: number;
  availableCredits: number;
  actionLabel?: string;
  isGuestMode?: boolean;
  onClose: () => void;
  onBuyCredits: () => void;
  onOpenAuthModal?: () => void;
}

export const InsufficientCreditsModal: React.FC<InsufficientCreditsModalProps> = ({
  isOpen,
  requiredCredits,
  availableCredits,
  actionLabel = 'run this action',
  isGuestMode = false,
  onClose,
  onBuyCredits,
  onOpenAuthModal
}) => {
  if (!isOpen) return null;

  const shortfall = Math.max(0, requiredCredits - availableCredits);

  return (
    <div
      className="fixed inset-0 z-[92] flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="insufficient-credits-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-[#fbf9f6] dark:bg-[#161e16] border border-[#e5dcd0] dark:border-[#2a3829] rounded-2xl shadow-warm-xl p-5 sm:p-6 space-y-4 arvify-section-enter"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#fdf4eb] dark:bg-[#2d2115] border border-[#edd5b4] dark:border-[#523b1c] flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-[#9b5514] dark:text-[#eab05c]" />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6d7768] hover:text-[#191c18] dark:text-[#8a9987] dark:hover:text-white hover:bg-[#ece6dc] dark:hover:bg-[#202b1f] transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1.5">
          <h3
            id="insufficient-credits-title"
            className="text-base font-bold text-[#191c18] dark:text-[#f0f5ef]"
          >
            {isGuestMode ? 'Sign in to get 50 free credits' : 'Not enough credits'}
          </h3>
          <p className="text-xs text-[#50584b] dark:text-[#a3b2a0] leading-relaxed">
            {isGuestMode ? (
              <>
                You need <strong>{requiredCredits} credits</strong> to {actionLabel}. Sign in to unlock your <strong>50 free welcome credits</strong> in demo mode.
              </>
            ) : (
              <>
                You need <strong>{requiredCredits} credits</strong> to {actionLabel}, and you currently have <strong>{availableCredits}</strong> ({shortfall} more needed).
              </>
            )}
          </p>
        </div>

        <div className="p-3 rounded-xl bg-white dark:bg-[#1a241a] border border-[#e5dcd0] dark:border-[#2a3829] flex items-center justify-between text-xs">
          <span className="text-[#50584b] dark:text-[#a3b2a0]">Estimated cost</span>
          <span className="font-bold text-[#852137] dark:text-[#f092a8] tabular-nums">
            {requiredCredits} credit{requiredCredits === 1 ? '' : 's'}
          </span>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 pt-2 border-t border-[#e5dcd0] dark:border-[#243023]">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#ece6dc] dark:bg-[#222d22] hover:bg-[#e1d8cb] dark:hover:bg-[#2a382a] text-[#2d332a] dark:text-[#d8e3d6] text-xs font-semibold transition-colors"
          >
            Cancel
          </button>

          {isGuestMode && onOpenAuthModal ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAuthModal();
              }}
              className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#852137] hover:bg-[#6f192c] text-white text-xs font-bold shadow-burgundy-cta inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign in free</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onClose();
                onBuyCredits();
              }}
              className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#852137] hover:bg-[#6f192c] text-white text-xs font-bold shadow-burgundy-cta inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Coins className="w-3.5 h-3.5" />
              <span>Buy credits</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
