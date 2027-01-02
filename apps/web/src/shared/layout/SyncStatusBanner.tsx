import React, { useState } from 'react';
import { LogIn, X } from 'lucide-react';

/** The only fields this banner needs from the session user. */
interface SyncStatusUser {
  id: string;
  email?: string | null;
}

interface SyncStatusBannerProps {
  /** Signed-in user, or null in guest mode. */
  user: SyncStatusUser | null;
  /** Opens the auth modal. */
  onSignIn: () => void;
}

/**
 * Cloud-save / guest-mode banner under the header.
 * Owns its dismissal state because nothing else needs it.
 */
export const SyncStatusBanner: React.FC<SyncStatusBannerProps> = ({ user, onSignIn }) => {
  const [isDismissed, setIsDismissed] = useState(false);

  if (!user && isDismissed) return null;

  return (
    <div
      className={`px-3 sm:px-6 py-2 backdrop-blur-xs border-b flex flex-wrap items-center justify-between gap-2 text-xs transition-colors ${
        user
          ? 'bg-[#f5f0e7]/90 dark:bg-[#161e16]/90 border-[#e5dcd0] dark:border-[#243023] text-[#50584b] dark:text-[#a3b2a0]'
          : 'bg-[#fdf7ec] dark:bg-[#231d13] border-[#ead8ba] dark:border-[#493a21] text-[#5a4220] dark:text-[#ebd0a4]'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${
            user ? 'bg-[#1f7a67] dark:bg-[#38b296]' : 'bg-[#b4691e] dark:bg-[#e29a4b]'
          }`}
        />
        {user ? (
          <span className="flex items-center gap-1.5 text-[#1c221b] dark:text-[#e1ebe0] truncate">
            <span className="font-semibold">Cloud Save On</span>
            <span className="text-[#8e988b]">·</span>
            <span className="text-[#852137] dark:text-[#f092a8] font-medium truncate">
              {user.email || user.id.substring(0, 8)}
            </span>
          </span>
        ) : (
          <span className="font-medium leading-snug">
            You&apos;re in guest mode. Your work is lost when you close this tab. Sign in to save it.
          </span>
        )}
      </div>

      {!user && (
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onSignIn}
            className="px-2.5 py-1 rounded-lg bg-[#852137] hover:bg-[#6f192c] text-white flex items-center gap-1.5 font-semibold text-[11px] whitespace-nowrap transition-colors shadow-xs"
          >
            <LogIn className="w-3 h-3" />
            <span>Sign in to save</span>
          </button>
          <button
            type="button"
            onClick={() => setIsDismissed(true)}
            aria-label="Dismiss guest mode banner"
            title="Dismiss"
            className="p-1 rounded-lg text-[#7d5e30] dark:text-[#d8b884] hover:bg-[#efe2ca] dark:hover:bg-[#362c1c] transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
