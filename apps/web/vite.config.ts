import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import { nitro } from 'nitro/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  return {
    // tanstackStart() must come before the React plugin; nitro() emits the
    // Node production server at .output/server/index.mjs.
    // traceDeps keeps @google/genai out of the Nitro bundle on Node builds.
    plugins: [
      tanstackStart(),
      nitro({
        // Default: Node server (.output/server/index.mjs for `bun run start`).
        // DEPLOY_TARGET=cloudflare (used by `bun run deploy`) switches Nitro to
        // the Workers preset; wrangler.toml serves .output/server + assets.
        // On Workers the genai library is inlined (with the node:fs stub
        // aliased below) because workerd has no filesystem and cannot load
        // the traced externals. Node builds keep it traced.
        preset: process.env.DEPLOY_TARGET === 'cloudflare' ? 'cloudflare-module' : undefined,
        traceDeps:
          process.env.DEPLOY_TARGET === 'cloudflare'
            ? []
            : ['@google/genai'],
        ...(process.env.DEPLOY_TARGET === 'cloudflare'
          ? { externals: { inline: ['@google/genai'] } }
          : {})
      }),
      react(),
      tailwindcss(),
    ],
    resolve: {
      // Regex aliases, longest prefix (@root/) first so '@' cannot shadow it.
      alias: [
        { find: /^@root\//, replacement: path.resolve(import.meta.dirname, '.') + '/' },
        { find: /^@\//, replacement: path.resolve(import.meta.dirname, 'src') + '/' },
        ...(process.env.DEPLOY_TARGET === 'cloudflare'
          ? [
              {
                find: /^node:fs(\/promises)?$/,
                replacement: path.resolve(import.meta.dirname, 'src/server/workers/nodeFsStub.ts')
              },
              {
                find: /^fs(\/promises)?$/,
                replacement: path.resolve(import.meta.dirname, 'src/server/workers/nodeFsStub.ts')
              }
            ]
          : [])
      ],
      tsconfigPaths: true,
    },
    server: {
      port: 3000,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
