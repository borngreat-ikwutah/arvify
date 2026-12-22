import React, { useState, useEffect } from 'react';
import {
  AlertCircle,
  X,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  Cloud
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ArvifyMark } from '../brand/ArvifyLogo';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose }) => {
  const {
    firebaseUser,
    loginWithGoogle,
    loading,
    error,
    errorReason,
    clearError
  } = useAuth();

  const [isSubmitting, setIsSubmitting] = useState(false);

  // Automatically close when signed in
  useEffect(() => {
    if (firebaseUser && isOpen) {
      onClose();
    }
  }, [firebaseUser, isOpen, onClose]);

  if (!isOpen) return null;

  const handleGoogleClick = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    const success = await loginWithGoogle();
    setIsSubmitting(false);
    if (success) {
      onClose();
    }
  };

  const handleContinueAsGuest = () => {
    clearError();
    onClose();
  };

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 font-sans select-none overflow-y-auto">
      <div className="bg-[#faf8f5] dark:bg-[#151c15] border border-[#e7dfd5] dark:border-[#2b382a] rounded-3xl w-full max-w-md p-7 sm:p-8 space-y-5 relative shadow-2xl transition-all my-8">
        {/* Close Button */}
        <button
          type="button"
          onClick={handleContinueAsGuest}
          className="absolute top-5 right-5 p-2 rounded-xl text-[#7d8778] hover:text-[#191c18] dark:hover:text-white hover:bg-[#ede7dd] dark:hover:bg-[#202b20] transition-colors"
          aria-label="Close sign-in modal"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Brand Header */}
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <ArvifyMark size="md" variant="auto" framed />
            <div>
              <span className="text-base font-bold text-[#191c18] dark:text-[#f0f5ef] tracking-tight block leading-tight">
                Arvify
              </span>
              <span className="text-[11px] font-medium text-[#7a1c30] dark:text-[#f092a8]">
                Simple AI Workflows
              </span>
            </div>
          </div>

          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#191c18] dark:text-[#f0f5ef] tracking-tight">
              Sign in to save your work online
            </h2>
            <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-1.5 leading-relaxed">
              Use your Google account to back up autoships, workflows, AI assistants, and shared links across any device.
            </p>
          </div>
        </div>

        {/* Friendly Error Banner */}
        {error && (
          <div className="p-3.5 rounded-2xl bg-[#fbf3f5] dark:bg-[#351821] border border-[#e2b0bc] dark:border-[#5f2937] text-[#7a1c30] dark:text-[#f092a8] text-xs space-y-2.5">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#7a1c30] dark:text-[#f092a8]" />
              <span className="flex-1 leading-snug">{error}</span>
            </div>

            {errorReason === 'popup_blocked' && currentUrl && (
              <a
                href={currentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#26141a] border border-[#e2b0bc] dark:border-[#5f2937] text-[11px] font-semibold text-[#7a1c30] dark:text-[#f092a8] hover:bg-[#fdf8f9] transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Arvify in a New Tab</span>
              </a>
            )}
          </div>
        )}

        {/* Primary Google Sign-In */}
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleGoogleClick}
            disabled={loading || isSubmitting}
            className="w-full py-3 px-4 bg-[#3d523c] hover:bg-[#324331] text-white font-semibold text-xs rounded-2xl transition-all shadow-olive-cta flex items-center justify-center gap-2.5 disabled:opacity-50 cursor-pointer"
          >
            <span className="w-5 h-5 rounded-full bg-white flex items-center justify-center shrink-0">
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.66v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.15z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.14C3.26 21.36 7.33 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.59H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.41l4.03-3.14z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.59l4.03 3.14c.95-2.83 3.6-4.98 6.72-4.98z"
                />
              </svg>
            </span>
            <span>{isSubmitting ? 'Opening Google Sign-In...' : 'Continue with Google'}</span>
          </button>

          <button
            type="button"
            onClick={handleContinueAsGuest}
            disabled={isSubmitting}
            className="w-full py-2.5 px-4 bg-white dark:bg-[#1e271e] hover:bg-[#f3ede3] dark:hover:bg-[#253225] text-[#191c18] dark:text-[#f0f5ef] font-semibold text-xs rounded-2xl border border-[#ded5c7] dark:border-[#2b382a] transition-all cursor-pointer"
          >
            Continue in Guest Mode (Saved on this device)
          </button>
        </div>

        {/* What Sign-In Unlocks */}
        <div className="p-3.5 rounded-2xl bg-[#fbf9f5] dark:bg-[#182118] border border-[#e7dfd5] dark:border-[#243023] space-y-2 text-[11px] text-[#50584b] dark:text-[#a3b2a0]">
          <div className="flex items-center gap-2">
            <Cloud className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#86b37e] shrink-0" />
            <span>Sync autoships, workflows, and assistants online</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#86b37e] shrink-0" />
            <span>Share live workflow links with teammates</span>
          </div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#86b37e] shrink-0" />
            <span>Keep Secret Keys encrypted per account</span>
          </div>
        </div>

        {/* Terms of Service & Privacy Policy */}
        <div className="text-center text-[10px] text-[#7d8778] dark:text-[#889885] leading-relaxed">
          By continuing, you agree to Arvify&apos;s{' '}
          <a href="#terms" className="underline hover:text-[#191c18] dark:hover:text-white">
            Terms of Service
          </a>{' '}
          and{' '}
          <a href="#privacy" className="underline hover:text-[#191c18] dark:hover:text-white">
            Privacy Policy
          </a>
          .
        </div>
      </div>
    </div>
  );
};
