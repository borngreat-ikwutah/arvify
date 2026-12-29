import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';

import lightArtwork from '../assets/arvify_hero_editorial_light_1798105262819.jpg';
import darkArtwork from '../assets/arvify_hero_editorial_dark_1798105263359.jpg';

const LIGHT_ARTWORK_SRC = lightArtwork;
const DARK_ARTWORK_SRC = darkArtwork;

export function HeroConversionPanel() {
  const [lightFailed, setLightFailed] = useState(false);
  const [darkFailed, setDarkFailed] = useState(false);
  // Load only the artwork matching the active theme (halves hero payload);
  // the fallback backdrop covers the brief swap when toggling.
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined'
      ? document.documentElement.classList.contains('dark')
      : false,
  );
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setIsDark(root.classList.contains('dark'));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  return (
    <figure className="mx-auto w-full max-w-[1040px]">
      <div className="arvify-landing-editorial-frame relative overflow-hidden aspect-[16/10] sm:aspect-[16/9]">
        {/* Visually hidden accessible summary */}
        <p className="sr-only">
          Example: a Make workflow with three steps is converted by Arvify into an n8n workflow with
          the same three steps.
        </p>

        {/* Styled fallback backdrop (Zero-Broken-Image Policy) */}
        <div className="arvify-landing-editorial-fallback absolute inset-0" aria-hidden="true" />

        {/* Editorial studio photograph for the active theme only */}
        {!isDark && !lightFailed && (
          <img
            src={LIGHT_ARTWORK_SRC}
            alt="Three translucent glass slabs in forest green, warm cream, and deep maroon standing side by side on sunlit travertine"
            referrerPolicy="no-referrer"
            fetchPriority="high"
            decoding="async"
            onError={() => setLightFailed(true)}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        )}
        {isDark && !darkFailed && (
          <img
            src={DARK_ARTWORK_SRC}
            alt="Three translucent frosted glass slabs backlit in forest green, warm cream, and deep maroon on dark stone"
            referrerPolicy="no-referrer"
            fetchPriority="high"
            decoding="async"
            onError={() => setDarkFailed(true)}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        )}

        {/* Soft bottom scrim shown from tablet upward where the quiet single line sits */}
        <div className="arvify-landing-editorial-scrim hidden sm:block absolute inset-0" aria-hidden="true" />

        {/* Desktop & tablet: one serene floating caption inside open lower space */}
        <div className="hidden sm:flex absolute inset-x-0 bottom-0 items-end justify-between gap-6 p-7 lg:p-10">
          <p className="text-[24px] lg:text-[28px] font-semibold tracking-[-0.025em] leading-none text-[#FBF7F1]">
            Make → n8n · 3 steps
          </p>
          <span className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#EBF0EA]">
            <Lock className="h-3.5 w-3.5 shrink-0 opacity-90" aria-hidden="true" />
            Keys stay private in your Autoship
          </span>
        </div>
      </div>

      {/* Mobile: clean open-air caption underneath photo so artwork stays 100% uncluttered */}
      <figcaption className="mt-4 flex flex-col items-center gap-1 text-center sm:flex-row sm:justify-between sm:px-1">
        <span className="text-[14px] font-semibold text-landing-heading sm:hidden">
          Make → n8n · 3 steps
        </span>
        <span className="inline-flex items-center gap-1.5 text-[13px] text-landing-muted sm:hidden">
          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Keys stay private in your Autoship
        </span>
        <span className="text-[13px] text-landing-muted sm:ml-auto">
          Example preview. Not a live demo.
        </span>
      </figcaption>
    </figure>
  );
}
