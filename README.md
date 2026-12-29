# Arvify (monorepo)

Turborepo + Bun workspaces. Product requirements: [PRD.md](/home/borngreat-pc/Work/arvify/PRD.md).

| Package | Stack | Port |
|---|---|---|
| `apps/web` (`@arvify/web`) | TanStack Start + React + Vite + Nitro | 3000 |
| `apps/api` (`@arvify/api`) | Hono on Bun | 4000 |
| `packages/db` (`@arvify/db`) | Drizzle schema + Postgres client | — |

## Run

```bash
bun install
cp apps/web/.env.example apps/web/.env.local   # fill in keys
bun run dev                                     # turbo: web + api together
bun run dev:web                                 # web only
bun run dev:api                                 # api only
bun run build && bun run lint && bun run test   # turbo across packages
```

Web: http://localhost:3000 · API health: http://localhost:4000/api/health

The Hono API currently owns credits and connections; the remaining server
routes (copilot, integrations, publish, knowledge) still live in `apps/web`
and migrate incrementally. See `PRD.md` §9–10.
