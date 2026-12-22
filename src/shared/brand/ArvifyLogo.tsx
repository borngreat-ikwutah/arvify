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
 * Arvify Brand Mark:
 * Two interlocking orbital flow ribbons cradling a sculpted velvet-burgundy AI spark.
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

  const olivePrimary =
    variant === 'dark'
      ? '#88b880'
      : variant === 'light'
      ? '#3d523c'
      : 'currentColor';

  const oliveSecondary =
    variant === 'dark'
      ? '#6fa368'
      : variant === 'light'
      ? '#4f6b4d'
      : 'currentColor';

  const colorContainerClass =
    variant === 'auto' ? 'text-[#3d523c] dark:text-[#88b880]' : '';

  const burgundyFill = variant === 'dark' ? '#cf4b66' : '#7a1c30';
  const sparkInnerFill = variant === 'dark' ? '#faf7f2' : '#faf7f2';

  const svg = (
    <svg
      width={px}
      height={px}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`${colorContainerClass} ${framed ? '' : className} shrink-0`}
    >
      {/* Soft radial aura behind the central AI spark */}
      <circle
        cx="32"
        cy="32"
        r="13"
        fill={burgundyFill}
        fillOpacity={variant === 'dark' ? 0.18 : 0.1}
        className={animated ? 'arvify-mark-node arvify-mark-node-1' : ''}
      />

      {/* Upper-left orbital flow ribbon */}
      <path
        d="M12 34 C13 18, 25 11, 39 13.5 C43 14.5, 46 17, 48.5 20"
        pathLength={100}
        stroke={olivePrimary}
        strokeWidth="5.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={animated ? 'arvify-mark-path arvify-mark-path-1' : ''}
      />

      {/* Lower-right counter-flow orbital ribbon */}
      <path
        d="M52 30 C51 46, 39 53, 25 50.5 C21 49.5, 18 47, 15.5 44"
        pathLength={100}
        stroke={oliveSecondary}
        strokeOpacity={variant === 'auto' ? 0.88 : 1}
        strokeWidth="5.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={animated ? 'arvify-mark-path arvify-mark-path-2' : ''}
      />

      {/* Subtle directional accent ticks on the two orbital tips */}
      <circle
        cx="48.5"
        cy="20"
        r="2.1"
        fill={sparkInnerFill}
        fillOpacity={variant === 'dark' ? 0.9 : 0.85}
        className={animated ? 'arvify-mark-node arvify-mark-node-2' : ''}
      />
      <circle
        cx="15.5"
        cy="44"
        r="2.1"
        fill={sparkInnerFill}
        fillOpacity={variant === 'dark' ? 0.9 : 0.85}
        className={animated ? 'arvify-mark-node arvify-mark-node-2' : ''}
      />

      {/* Central Sculpted 4-Point AI Spark (Velvet Burgundy) */}
      <path
        d="M32 20.5 Q33.9 30.1 43.5 32 Q33.9 33.9 32 43.5 Q30.1 33.9 20.5 32 Q30.1 30.1 32 20.5 Z"
        fill={burgundyFill}
        className={animated ? 'arvify-mark-node arvify-mark-node-3' : ''}
      />

      {/* Crisp Inner Diamond Core */}
      <path
        d="M32 28.4 L35.6 32 L32 35.6 L28.4 32 Z"
        fill={sparkInnerFill}
        className={animated ? 'arvify-mark-node arvify-mark-node-3' : ''}
      />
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
