import React, { useEffect, useState, useCallback, useId } from 'react';
import { ArrowLeft, ArrowRight, Check, Compass, X } from 'lucide-react';
import { GuidedTourStep, TourPlacement } from '../../data/guidedTourSteps';

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface GuidedTourProps {
  isOpen: boolean;
  steps: GuidedTourStep[];
  currentStepIndex: number;
  onStepChange: (nextIndex: number) => void;
  onClose: (completed: boolean) => void;
  activeSection?: string;
  onNavigateSection?: (sectionKey: string) => void;
}

const TOOLTIP_MAX_WIDTH = 360;
const VIEWPORT_MARGIN = 14;
const CARD_GAP = 14;

export const GuidedTour: React.FC<GuidedTourProps> = ({
  isOpen,
  steps,
  currentStepIndex,
  onStepChange,
  onClose,
  activeSection,
  onNavigateSection
}) => {
  const maskId = useId().replace(/:/g, '_');
  const [spotlightRect, setSpotlightRect] = useState<SpotlightRect | null>(null);
  const [viewport, setViewport] = useState<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800
  });

  const step = steps[currentStepIndex];
  const isFirstStep = currentStepIndex === 0;
  const isLastStep = currentStepIndex === steps.length - 1;

  // Measure target element bounding rect with viewport clamping so tall panels remain framed nicely
  const measureTarget = useCallback(
    (shouldScroll: boolean) => {
      if (!isOpen || !step) return false;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setViewport({ w: vw, h: vh });

      let el = document.querySelector(step.targetSelector) as HTMLElement | null;
      if (!el && step.fallbackSelector) {
        el = document.querySelector(step.fallbackSelector) as HTMLElement | null;
      }

      if (!el) {
        setSpotlightRect(null);
        return false;
      }

      if (shouldScroll) {
        const initialRect = el.getBoundingClientRect();
        const outOfView = initialRect.top < 56 || initialRect.bottom > vh - 32;
        if (outOfView) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        }
      }

      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setSpotlightRect(null);
        return false;
      }

      const pad = step.spotlightPadding ?? 8;
      const rawTop = rect.top - pad;
      const rawLeft = rect.left - pad;
      const rawRight = rect.right + pad;
      const rawBottom = rect.bottom + pad;

      // Clamp to viewport bounds with minimal margin so spotlight never overflows screen
      const top = Math.max(6, rawTop);
      const left = Math.max(6, rawLeft);
      const bottom = Math.min(vh - 6, rawBottom);
      const right = Math.min(vw - 6, rawRight);

      setSpotlightRect({
        top,
        left,
        width: Math.max(24, right - left),
        height: Math.max(24, bottom - top)
      });

      return true;
    },
    [isOpen, step]
  );

  // Navigate to step's section when active step changes, then locate and spotlight target
  useEffect(() => {
    if (!isOpen || !step) return;

    if (step.section && onNavigateSection && activeSection !== step.section) {
      onNavigateSection(step.section);
    }

    let cancelled = false;
    let attempts = 0;
    let timerId: number | undefined;

    const tryLocate = () => {
      if (cancelled) return;
      const found = measureTarget(attempts === 0 || attempts === 2);
      attempts += 1;

      if (!found && attempts < 14) {
        timerId = window.setTimeout(tryLocate, 50);
      } else if (attempts === 1) {
        // Re-measure shortly after scroll/section transition settles
        timerId = window.setTimeout(() => {
          if (!cancelled) measureTarget(false);
        }, 240);
      }
    };

    const rafId = window.requestAnimationFrame(() => {
      tryLocate();
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      if (timerId) window.clearTimeout(timerId);
    };
  }, [isOpen, step, activeSection, onNavigateSection, measureTarget]);

  // Keep spotlight aligned on resize or scroll
  useEffect(() => {
    if (!isOpen) return;

    const handleReposition = () => {
      measureTarget(false);
    };

    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [isOpen, measureTarget]);

  // Keyboard navigation: Esc to skip, Left/Right arrows to step
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose(false);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (isLastStep) {
          onClose(true);
        } else {
          onStepChange(currentStepIndex + 1);
        }
      } else if (e.key === 'ArrowLeft' && !isFirstStep) {
        e.preventDefault();
        onStepChange(currentStepIndex - 1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isFirstStep, isLastStep, currentStepIndex, onStepChange, onClose]);

  if (!isOpen || !step) return null;

  const isMobile = viewport.w < 640;
  const cardWidth = Math.min(TOOLTIP_MAX_WIDTH, viewport.w - VIEWPORT_MARGIN * 2);
  const estimatedCardHeight = 228;

  const computeCardStyle = (): React.CSSProperties => {
    // On mobile viewports, dock cleanly at bottom center so content above stays readable
    if (isMobile || !spotlightRect || step.placement === 'center') {
      if (isMobile) {
        return {
          left: `${(viewport.w - cardWidth) / 2}px`,
          bottom: `${VIEWPORT_MARGIN}px`,
          width: `${cardWidth}px`
        };
      }
      if (!spotlightRect || step.placement === 'center') {
        return {
          left: '50%',
          top: '50%',
          transform: 'translate(-50%, -50%)',
          width: `${cardWidth}px`
        };
      }
    }

    const r = spotlightRect;
    const spaceAbove = r.top - VIEWPORT_MARGIN;
    const spaceBelow = viewport.h - (r.top + r.height) - VIEWPORT_MARGIN;
    const spaceRight = viewport.w - (r.left + r.width) - VIEWPORT_MARGIN;
    const spaceLeft = r.left - VIEWPORT_MARGIN;

    const preferred: TourPlacement = step.placement || 'auto';

    const fitsRight = spaceRight >= cardWidth + CARD_GAP;
    const fitsLeft = spaceLeft >= cardWidth + CARD_GAP;
    const fitsBelow = spaceBelow >= estimatedCardHeight + CARD_GAP;
    const fitsAbove = spaceAbove >= estimatedCardHeight + CARD_GAP;

    let chosen: 'top' | 'bottom' | 'left' | 'right' | 'docked-bottom' = 'docked-bottom';

    if (preferred === 'right' && fitsRight) chosen = 'right';
    else if (preferred === 'left' && fitsLeft) chosen = 'left';
    else if (preferred === 'bottom' && fitsBelow) chosen = 'bottom';
    else if (preferred === 'top' && fitsAbove) chosen = 'top';
    else if (fitsBelow) chosen = 'bottom';
    else if (fitsRight) chosen = 'right';
    else if (fitsAbove) chosen = 'top';
    else if (fitsLeft) chosen = 'left';

    const clampLeft = (val: number) =>
      Math.max(VIEWPORT_MARGIN, Math.min(viewport.w - cardWidth - VIEWPORT_MARGIN, val));
    const clampTop = (val: number) =>
      Math.max(VIEWPORT_MARGIN, Math.min(viewport.h - estimatedCardHeight - VIEWPORT_MARGIN, val));

    if (chosen === 'bottom') {
      return {
        top: `${r.top + r.height + CARD_GAP}px`,
        left: `${clampLeft(r.left + r.width / 2 - cardWidth / 2)}px`,
        width: `${cardWidth}px`
      };
    }

    if (chosen === 'top') {
      return {
        bottom: `${viewport.h - r.top + CARD_GAP}px`,
        left: `${clampLeft(r.left + r.width / 2 - cardWidth / 2)}px`,
        width: `${cardWidth}px`
      };
    }

    if (chosen === 'right') {
      return {
        top: `${clampTop(r.top + Math.min(36, r.height / 4))}px`,
        left: `${r.left + r.width + CARD_GAP}px`,
        width: `${cardWidth}px`
      };
    }

    if (chosen === 'left') {
      return {
        top: `${clampTop(r.top + Math.min(36, r.height / 4))}px`,
        left: `${r.left - cardWidth - CARD_GAP}px`,
        width: `${cardWidth}px`
      };
    }

    // Fallback when target spans nearly full screen height: dock cleanly bottom-right inside viewport
    return {
      bottom: `${VIEWPORT_MARGIN + 8}px`,
      right: `${VIEWPORT_MARGIN + 8}px`,
      width: `${cardWidth}px`
    };
  };

  const cardStyle = computeCardStyle();

  return (
    <div
      className="fixed inset-0 z-50 select-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="arvify-tour-title"
    >
      {/* Soft Dark Overlay with Rounded SVG Spotlight Cutout */}
      <svg
        className="fixed inset-0 w-full h-full pointer-events-auto"
        width={viewport.w}
        height={viewport.h}
        aria-hidden="true"
      >
        <defs>
          <mask id={maskId}>
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {spotlightRect && (
              <rect
                x={spotlightRect.left}
                y={spotlightRect.top}
                width={spotlightRect.width}
                height={spotlightRect.height}
                rx={16}
                ry={16}
                fill="black"
                className="transition-all duration-300 ease-out"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(18, 22, 17, 0.72)"
          mask={`url(#${maskId})`}
        />
      </svg>

      {/* Crisp Warm Spotlight Border Halo */}
      {spotlightRect && (
        <div
          className="fixed pointer-events-none rounded-2xl border-2 border-[#faf7f2]/85 dark:border-[#a7c4a1]/75 shadow-[0_0_0_4px_rgba(61,82,60,0.28)] transition-all duration-300 ease-out"
          style={{
            top: `${spotlightRect.top}px`,
            left: `${spotlightRect.left}px`,
            width: `${spotlightRect.width}px`,
            height: `${spotlightRect.height}px`
          }}
        />
      )}

      {/* Coach-Mark Card */}
      <div
        key={step.id}
        style={cardStyle}
        className="fixed z-10 pointer-events-auto max-h-[calc(100dvh-28px)] overflow-y-auto bg-[#fffdf9] dark:bg-[#192119] border border-[#dfd6c8] dark:border-[#2e3d2d] rounded-2xl shadow-warm-lg p-4 sm:p-5 space-y-3.5 sm:space-y-4 arvify-tour-card-enter"
      >
        {/* Top Row: Brand Kicker, Step Progress, Close */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-[#eef3ec] dark:bg-[#233122] text-[#3d523c] dark:text-[#86b37e] flex items-center justify-center shrink-0">
              <Compass className="w-3.5 h-3.5" />
            </span>
            <span className="text-[11px] font-mono tabular-nums font-semibold text-[#50584b] dark:text-[#a3b2a0]">
              Step {currentStepIndex + 1} of {steps.length}
            </span>
          </div>

          {/* Interactive Step Progress Dots */}
          <div className="flex items-center gap-1" aria-label="Tour progress">
            {steps.map((s, idx) => {
              const isCurrent = idx === currentStepIndex;
              const isDone = idx < currentStepIndex;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onStepChange(idx)}
                  title={s.title}
                  aria-label={`Jump to step ${idx + 1}: ${s.title}`}
                  className={`h-1.5 rounded-full transition-all duration-200 ${
                    isCurrent
                      ? 'w-5 bg-[#852137] dark:bg-[#f092a8]'
                      : isDone
                      ? 'w-2 bg-[#3d523c] dark:bg-[#7da575]'
                      : 'w-1.5 bg-[#d9d0c2] dark:bg-[#2e3d2d] hover:bg-[#b8ae9e]'
                  }`}
                />
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onClose(false)}
            className="p-1 rounded-lg text-[#50584b] dark:text-[#a3b2a0] hover:text-[#191c18] dark:hover:text-white hover:bg-[#f2ece3] dark:hover:bg-[#243023] transition-colors"
            title="Skip tour"
            aria-label="Skip guided tour"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Content */}
        <div className="space-y-1.5">
          <h3
            id="arvify-tour-title"
            className="text-base font-bold text-[#191c18] dark:text-[#f0f5ef] tracking-tight"
          >
            {step.title}
          </h3>
          <p className="text-xs text-[#50584b] dark:text-[#a3b2a0] leading-relaxed">
            {step.description}
          </p>
          {step.tip && (
            <p className="pt-1 text-[11px] font-medium text-[#3d523c] dark:text-[#86b37e]">
              Tip: {step.tip}
            </p>
          )}
        </div>

        {/* Footer Action Controls */}
        <div className="pt-3 border-t border-[#ece4da] dark:border-[#263325] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onClose(false)}
            className="text-xs font-medium text-[#50584b] dark:text-[#a3b2a0] hover:text-[#852137] dark:hover:text-[#f092a8] transition-colors px-1.5 py-1 whitespace-nowrap shrink-0"
          >
            Skip
          </button>

          <div className="flex items-center gap-2 shrink-0">
            {!isFirstStep && (
              <button
                type="button"
                onClick={() => onStepChange(currentStepIndex - 1)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#f4f0e8] dark:bg-[#202b20] hover:bg-[#eae3d6] dark:hover:bg-[#283627] text-[#191c18] dark:text-[#f0f5ef] border border-[#ded5c7] dark:border-[#2e3d2d] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (isLastStep) {
                  onClose(true);
                } else {
                  onStepChange(currentStepIndex + 1);
                }
              }}
              className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-[#852137] hover:bg-[#6f192c] text-white shadow-burgundy-cta flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0"
            >
              <span>{isLastStep ? 'Finish' : 'Next'}</span>
              {isLastStep ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <ArrowRight className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
