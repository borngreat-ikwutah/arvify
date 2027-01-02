export function ArvifyLogo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width="36"
        height="34"
        viewBox="0 0 40 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="h-[28px] w-[30px] sm:h-[34px] sm:w-[36px] shrink-0"
      >
        {/* Custom mark: two overlapping circles (maroon into olive) with a
            soft specular highlight, drawn from the supplied SVG geometry. */}
        <circle cx="14" cy="18" r="14" fill="#8a2a44" />
        <circle cx="26" cy="30" r="14" fill="#3d8a5c" opacity="0.92" />
        <ellipse cx="10" cy="12" rx="5" ry="3.2" fill="#ffffff" opacity="0.35" transform="rotate(-24 10 12)" />
      </svg>
      <span className="inline-flex items-baseline gap-1.5 leading-none">
        <span className="text-[21px] sm:text-[24px] font-bold tracking-[-0.03em] text-landing-heading">
          Arvify
        </span>
        <span className="text-[11px] sm:text-[12px] font-semibold text-landing-muted">by Feghe</span>
      </span>
    </span>
  );
}
