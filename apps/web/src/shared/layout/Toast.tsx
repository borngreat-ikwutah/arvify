import React from 'react';

interface ToastProps {
  message: string;
}

/** Bottom-right transient notification. Visibility is decided by the caller. */
export const Toast: React.FC<ToastProps> = ({ message }) => (
  <div className="fixed bottom-6 right-6 z-50 bg-[#191c18] border border-[#3d523c] text-[#f5ece5] px-4 py-2.5 rounded-xl shadow-warm-lg arvify-section-enter text-xs font-mono flex items-center gap-2">
    <span className="w-2 h-2 rounded-full bg-[#38b296]" />
    <span>{message}</span>
  </div>
);
