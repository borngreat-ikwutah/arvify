# Arvify — scoped agent instructions

This file scopes the global instructions in `~/.agents/AGENTS.md` (linked into every agent harness on this machine) to this repo. Read and follow the global file too; where the two conflict on styling, this file wins.

## Styling: Tailwind CSS (mandatory)

- This repo uses Tailwind CSS v4 via `@tailwindcss/vite` (`vite.config.ts`) and `@import "tailwindcss"` in `src/index.css`. There is no `tailwind.config.*` — theme goes in `@theme` in `src/index.css`.
- Style all components with Tailwind utility classes in `className`. This is the only styling mechanism for new or touched code.
- No new `.css`/`.scss` files, CSS modules, styled-components/emotion, or per-component `<style>` blocks.
- No inline `style={{...}}` except for a genuinely runtime-computed value that cannot be expressed as a class (e.g. position/size derived from data). If you use one, keep it to that single value.
- No arbitrary values (`bg-[#123456]`, `w-[137px]`) when a token or standard utility exists. Use the `@theme` tokens already defined (`olive-*`, `burgundy-*`, `cream-*`, `espresso-*`, `night-*`, `amber-ai`, `teal-ok`, …) e.g. `bg-cream-canvas text-espresso-text`. If a needed color/spacing/font is missing, add a token to `@theme` in `src/index.css` instead of hardcoding it in a component.
- Dark mode uses the existing class strategy: `@custom-variant dark (&:where(.dark, .dark *))` — use the `dark:` variant, not media-query CSS.
- Responsive styling is mobile-first with Tailwind breakpoints (`sm:`, `md:`, `lg:`).
- Do not use `@apply` to recreate component classes. If a class string repeats, extract a small React component in the feature folder that owns it — not a shared `utils`/`helpers` dumping ground (per the global file).
- Preserve accessibility: keep visible `focus-visible` states, do not remove outlines, and gate animations behind `prefers-reduced-motion` as the existing `src/index.css` keyframe utilities do.

## CSS file boundaries

- `src/index.css` may only gain: `@theme` tokens, the existing base-body rules, and named keyframe/utility classes in the established `arvify-*` pattern (defined once, reused). No per-component selectors.
- `src/features/landing/landing.css` is legacy. Do not add to it; when touching landing code, migrate the selectors you touch to Tailwind utilities in `LandingPage.tsx` and delete the migrated CSS.
- Do not guess Tailwind v4 APIs — check existing usage in `src/index.css`/`src/**/*.tsx` or the v4 docs first (e.g. no config file, `@theme`, `@custom-variant`).

## Verify before finishing

- Run `bun run lint` (typecheck) and `bun run test`; fix anything your change broke.
- Re-read your diff: no new CSS files, no inline styles, no hardcoded hex/arbitrary values where a token exists.
