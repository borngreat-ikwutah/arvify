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

## Deployment (Cloudflare Workers + CI/CD)

Both apps deploy as Workers (`apps/web/wrangler.toml`, `apps/api/wrangler.toml`).
Production deploys run in GitHub Actions (`.github/workflows/deploy.yml`) using
the Cloudflare account owner's repo secrets — `CLOUDFLARE_API_TOKEN` and
`CLOUDFLARE_ACCOUNT_ID` — never a local wrangler login.

- API auth is **Better Auth** (`apps/api/src/auth.ts`, email/password + sessions
  on **Cloudflare D1** via `@arvify/db`); runtime secrets: `BETTER_AUTH_SECRET`,
  `CONNECTIONS_ENCRYPTION_KEY`. Create the D1 database once with the account
  owner's credentials (`wrangler d1 create arvify-db`), paste its ID into
  `apps/api/wrangler.toml`, and apply `apps/api/db/migrations` with
  `wrangler d1 migrations apply DB --remote`. The web app's Firebase client
  auth migrates to Better Auth next.
- Local checks without deploying: `bunx wrangler deploy --dry-run` in each app
  (web: run `DEPLOY_TARGET=cloudflare bun run build` first).
