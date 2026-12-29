import React from 'react';

export type ArvifyLogoVariant = 'auto' | 'light' | 'dark';
export type ArvifyMarkSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface ArvifyMarkProps {
  size?: ArvifyMarkSize | number;
  variant?: ArvifyLogoVariant;
  framed?: boolean;
  animated?: boolean;
  className?: string;
}

const SIZE_MAP: Record<ArvifyMarkSize, number> = {
  xs: 20,
  sm: 28,
  md: 36,
  lg: 48,
  xl: 68
};

/**
 * Arvify Brand Mark: two overlapping circles (maroon into olive).
 * Used across the app (sidebar, header, auth modal) and the landing page.
 */
export const ArvifyMark: React.FC<ArvifyMarkProps> = ({
  size = 'sm',
  variant = 'auto',
  framed = false,
  animated = false,
  className = ''
}) => {
  const px = typeof size === 'number' ? size : SIZE_MAP[size];

  const frameClass =
    variant === 'dark'
      ? 'bg-[#1c241b] border-[#324330] shadow-warm-md'
      : variant === 'light'
      ? 'bg-[#faf7f2] border-[#ded5c7] shadow-warm-sm'
      : 'bg-[#faf7f2] dark:bg-[#1c241b] border-[#ded5c7] dark:border-[#324330] shadow-warm-sm';





  const svg = (
    <svg
      width={px}
      height={px}
      viewBox="0 4 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`${framed ? '' : className} shrink-0`}
    >
      {/* Custom mark: two overlapping circles (maroon into olive) with a
          soft specular highlight. Same artwork as the landing logo. */}
      <circle
        cx="14"
        cy="18"
        r="14"
        fill="#8a2a44"
        className={animated ? 'arvify-mark-node arvify-mark-node-1' : ''}
      />
      <circle
        cx="26"
        cy="30"
        r="14"
        fill="#3d8a5c"
        opacity="0.92"
        className={animated ? 'arvify-mark-node arvify-mark-node-2' : ''}
      />
      <ellipse cx="10" cy="12" rx="5" ry="3.2" fill="#ffffff" opacity="0.35" transform="rotate(-24 10 12)" />
    </svg>
  );

  if (!framed) return svg;

  const boxSize = Math.round(px * 1.38);
  const radiusClass = px >= 48 ? 'rounded-2xl' : 'rounded-xl';

  return (
    <div
      style={{ width: boxSize, height: boxSize }}
      className={`inline-flex items-center justify-center border shrink-0 ${radiusClass} ${frameClass} ${className}`}
    >
      {svg}
    </div>
  );
};

interface ArvifyLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'hero';
  variant?: ArvifyLogoVariant;
  framedMark?: boolean;
  animated?: boolean;
  className?: string;
}

export const ArvifyLogo: React.FC<ArvifyLogoProps> = ({
  size = 'md',
  variant = 'auto',
  framedMark = false,
  animated = false,
  className = ''
}) => {
  const markSizeMap: Record<'sm' | 'md' | 'lg' | 'hero', ArvifyMarkSize> = {
    sm: 'xs',
    md: 'sm',
    lg: 'lg',
    hero: 'xl'
  };

  const wordmarkClassMap: Record<'sm' | 'md' | 'lg' | 'hero', string> = {
    sm: 'text-sm font-bold tracking-tight',
    md: 'text-base font-bold tracking-tight',
    lg: 'text-2xl font-bold tracking-[-0.03em]',
    hero: 'text-4xl sm:text-5xl font-bold tracking-[-0.035em]'
  };

  const wordmarkColor =
    variant === 'dark'
      ? 'text-[#f7f2e9]'
      : variant === 'light'
      ? 'text-[#191c18]'
      : 'text-[#191c18] dark:text-[#f0f5ef]';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <ArvifyMark
        size={markSizeMap[size]}
        variant={variant}
        framed={framedMark}
        animated={animated}
      />
      <span className={`${wordmarkClassMap[size]} ${wordmarkColor} whitespace-nowrap`}>
        Arvify
      </span>
    </div>
  );
};
