# Hono API hardening plan

## What changes

The Hono API at `apps/api` gets working Better Auth, honest tests, boundary guards, and an atomic credits spend on D1. Deploy placeholders and the web cutover stay as later phases.

Premises tested before writing this plan:

- Premise: green lint and test means auth works. False. Sign-up returns 500 on HEAD `9182e30` with a Drizzle schema mismatch. Measured with `wrangler dev` against local D1.
- Premise: the Postgres audit still applies. False. `@arvify/db` moved to D1/SQLite in `9182e30`. Postgres, Hyperdrive, and `DATABASE_URL` findings are closed by that commit.
- Premise: the mapped-schema fix works. True. A throwaway prototype in `/tmp/opencode/auth-proto` passed sign-up, get-session, and credits balance (50) with only the schema map changed.

## PR order and dependencies

| PR | Change | Depends on | May touch |
|---|---|---|---|
| PR1 | Map Better Auth models to the Drizzle tables | Nothing. Branches from trunk. | `apps/api/src/auth.ts` |
| PR2 | Add the behavior smoke script as the api test | PR1 for a green run. The script lands first and fails on trunk. | `apps/api/scripts/smoke-test.sh`, `apps/api/package.json` |
| PR3 | Harden the HTTP boundary in the Hono entry | PR1. Code is independent of PR2. Landing after PR2 lets the smoke script cover it. | `apps/api/src/index.ts` |
| PR4 | Make credits spend atomic on D1 and fix the timestamp index | PR1. Code is independent of PR2 and PR3. | `apps/api/src/credits/service.ts`, `packages/db/src/schema/credits.ts`, `apps/api/db/migrations/0002_*.sql` |
| PR5 | Replace wrangler placeholders and deploy | PR1 to PR4. Operator owned. | `apps/api/wrangler.toml`, Cloudflare account settings |
| PR6 | Point web at the api and delete the web duplicates | PR5. Separate phase. | `apps/web/**` |

Each PR ends in a check. Do not start the next PR until the current check passes.

## PR1. Map Better Auth models to the Drizzle tables

Depends on nothing.

Files: `apps/api/src/auth.ts` only.

- [x] Prototype proved the shape in `/tmp/opencode/auth-proto`. Throwaway. Not shippable.
- [x] Pass `schema: { user: authUsers, session: authSessions, account: authAccounts, verification: authVerifications }` to `drizzleAdapter`. Keep `provider: 'sqlite'`.
- [x] Result you see: sign-up returns 200 and a session cookie.
- [x] Unit check: `bun run lint` in `apps/api` and `packages/db`.
- [x] Live check: `wrangler dev` with local D1. Sign up a fresh user. Expect 200, a `better-auth.session_token` cookie, then `GET /api/auth/get-session` returns that user, then `GET /api/credits/balance` returns 50.
- [ ] Perf check: 20 sequential `GET /api/health` requests against local `wrangler dev`. Baseline from trunk first. Fail if any request errors or median latency exceeds 500 ms locally.

## PR2. Behavior smoke script as the api test

Depends on PR1 for a green run. The script itself does not depend on PR3 or PR4, so it lands first and fails on trunk.

Files: `apps/api/scripts/smoke-test.sh`, `apps/api/package.json`.

- [x] Replace the placeholder test script with a bash script that starts `wrangler dev` on a fixed local port, applies local migrations, writes throwaway `.dev.vars`, and removes them on exit.
- [x] Assert observable behavior only. Sign-up, session, balance 50, spend 10 then balance 40, replayed idempotency key returns `duplicate: true` and balance stays 40, overspend returns 402, connection create masks secrets and never returns the plaintext.
- [x] Result you see: `bun run test` in `apps/api` prints PASS lines and exits 0. On unmodified trunk it exits nonzero at sign-up.
- [x] Unit check: the script run above. There is no smaller unit.
- [x] Live check: the script is the live check. It drives the real Worker surface over HTTP.
- [ ] Perf check: the script prints one timing per step. Fail if sign-up or balance exceeds 2 s against local D1.

## PR3. Harden the HTTP boundary

Depends on PR1. Independent of PR4.

Files: `apps/api/src/index.ts`.

- [x] CORS: set `credentials: true`. Return the configured `WEB_ORIGIN` only when the request `Origin` matches it. Drop other origins.
- [x] Add `app.onError` and `app.notFound` handlers that return JSON `{ ok: false, error }`. Log the error message server side. Return a correlation id in the 500 body.
- [x] Check store configuration before auth on credits and connections routes. Unconfigured DB returns 503, not a misleading 401.
- [x] Cap input lengths at the route boundary. `name` and `appId` at 128 chars. `description` at 500. `idempotencyKey` and `relatedId` at 128. Connection payload at 20 keys and 16384 serialized chars.
- [x] Type the route helpers with the Hono `Context` for this app. Remove `any`.
- [x] Make `/api/health` report `dbConfigured` and run one `SELECT 1` when a binding exists. Return 503 when the query fails.
- [x] Result you see: preflight from the web origin carries `Access-Control-Allow-Credentials: true`. Unknown paths return JSON. Oversized payloads return 400.
- [x] Unit check: PR2 script plus lint.
- [x] Live check: curl preflight with `Origin: http://localhost:3000`, curl an unknown path, POST a connection with 21 payload keys and expect 400.
- [ ] Perf check: 20 sequential health requests. Fail if median latency rises more than 50 percent over the PR1 baseline.

## PR4. Atomic credits spend on D1

Depends on PR1. Independent of PR3.

Files: `apps/api/src/credits/service.ts`, `packages/db/src/schema/credits.ts`, one new migration in `apps/api/db/migrations`.

Root cause: `spendCredits` reads the balance, compares it, then inserts in separate awaits. Two concurrent spends can both pass the check. The old Postgres lock comment now describes a select with no lock. D1 serializes writes, but it does not serialize the read-compare-insert sequence across requests.

Second defect in the same file group: `credit_transactions_user_created_at_idx` is unique on `(user_id, created_at)` and `created_at` has one second resolution. A bonus and a spend in the same second collide.

- [x] Replace check-then-insert with one conditional statement. Insert the usage row only when no row with the scoped idempotency key exists and the summed balance covers the amount. Use `RETURNING` to read the inserted row in the same statement.
- [x] After the insert, read back by idempotency key. Row present means success or duplicate. No row means insufficient credits. Recompute the returned balance with one sum query.
- [x] Delete `lockUserRow`, `runSerialized`, and the stale Postgres comments.
- [x] Change the `(user_id, created_at)` index from unique to plain in the schema. Add migration `0002` that drops the unique index and recreates it as a plain index. Mirror the schema change only. Do not regenerate the drizzle snapshot in this PR.
- [x] Result you see: parallel spends never drive the balance below zero. Two inserts in the same second both land.
- [x] Unit check: PR2 script plus lint.
- [x] Live check: fresh user, balance 50. Fire 10 parallel spends of 10 with distinct keys. Expect exactly 5 successes, 5 rejections with 402, final balance 0. Then spend the same key twice and expect one charge.
- [ ] Perf check: 20 sequential spends of 1 against local D1. Baseline from trunk first. Fail if median latency exceeds 500 ms locally or rises more than 50 percent over baseline.

## Execution log

Executed PR1 to PR4 in the working tree on branch `feat/monorepo-turborepo-hono`. Nothing is committed.

- Failing check first: smoke script on unmodified code failed at sign-up with HTTP 500 and the schema mismatch in the server log.
- PR1: mapped-schema diff matches the prototype diff exactly. Sign-up, session, and balance 50 pass live.
- PR4 evidence during the run: parallel spends returned eight HTTP 500s from the unique `(user_id, created_at)` index before the migration, then exactly 4 of 10 successes after. Ledger sum after the parallel round is 0.
- PR3 evidence: oversized payload returns 400, CORS preflight carries credentials, unknown path returns JSON.
- Verification: `bun run lint` passes in all 3 packages. `bun run test` passes in web and api. The api smoke script passes 15 checks.
- Perf boxes stay unchecked. Local wrangler numbers carry startup and compile variance (sign-up 0.9 s to 5.6 s across runs), so a median against a trunk baseline proves nothing here. Measure against the deployed Worker in PR5.
- Remaining: PR5 placeholders and deploy (operator owned), PR6 web cutover (separate phase), drizzle snapshot regeneration for the index change.

## Execution log addendum (PR5 prep and PR6)

- PR5 code side is ready. `wrangler deploy --dry-run` bundles at 404.75 KiB gzip with the DB binding resolved. `wrangler whoami` reports not authenticated, so creating the D1 database, replacing placeholders in wrangler.toml, applying remote migrations, and setting secrets remain operator steps.
- PR6 measured fact: web credits and connections services were in-memory mocks and never called the web routes. Both services are now async api clients. Callers updated in app.tsx, AutomationStudio, StepConfigPanel, ConnectionsManager, CreditsWalletPage, and BuyCreditsModal.
- BuyCreditsModal no longer mints credits client side. Checkout shows that no payment provider is connected.
- The simulate-next-day demo is removed. The server owns the refill calendar.
- Web tests for credits, crypto, and schema moved to apps/api/tests and now run against the api and db packages. Root lint and root test pass.
- Remaining: PR5 operator steps, Google provider on Better Auth (deferred), Firebase identity deletion after Firestore migrates, drizzle snapshot regeneration for the index change.

## PR5. Deploy placeholders and first deploy

Depends on PR1 to PR4. Operator owned. Poteto mode pauses before deploys.

Files: `apps/api/wrangler.toml`, Cloudflare account settings, Worker secrets.

- [ ] Create the D1 database. Paste the real `database_id`. Remove `REPLACE_WITH_D1_DATABASE_ID`.
- [ ] Set `BETTER_AUTH_URL` and `WEB_ORIGIN` to the deployed origins. Remove `<account-subdomain>`.
- [ ] Apply migrations remote. Set `BETTER_AUTH_SECRET` and `CONNECTIONS_ENCRYPTION_KEY` as Worker secrets.
- [ ] Deploy the api. Run the PR2 curl flow against the deployed origin.
- [ ] Result you see: deployed sign-up returns 200 and balance returns 50.

## PR6. Web cutover and legacy deletion

Depends on PR5. Separate phase. Do not start it in the same run as PR1 to PR4.

- [x] Point web credits/connections calls at the api (VITE_API_URL, default http://localhost:8787). Better Auth client added; email/password sign-in mirrors into the api (transitional bridge in features/auth/apiAuth.ts).
- [x] Delete the web credits and connections routes and the web server copies of the services (routes, server/credits, server/connections, server/db, web drizzle.config).
- [ ] Delete the Firebase identity path only when no caller remains. Firestore and the copilot routes still use Firebase Auth. Google sign-in stays Firebase-only until Better Auth gets a Google provider (deferred by operator).
- [ ] Result you see: web sign-in creates a Better Auth session and credits load from the api.

## Explicitly out of scope

- Rate limiting on the api. No route needs it before PR5 traffic exists.
- OAuth providers. Email and password only, as today.
- The unused Postgres-era schema tables (`workflows`, `listings`, `runs`, `workspaces`). They cost nothing at runtime. Deleting them is its own decision.
