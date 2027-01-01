# Backend structure process

## What changes

One backend Worker owns all server logic and all database access. The web Worker serves pages and assets only. Today server logic is split across two Workers. The api Worker owns auth, credits, connections, and waitlist. The web Worker still owns copilot, knowledge, agents, integrations, templates, publish check, and test-run routes. The browser owns workspace and workflow persistence in local storage. This process removes the split in seven PRs.

Module shapes, types, and the TypeScript bar live in [backend-architecture.md](./backend-architecture.md). That document is normative. Code that deviates from it needs an amendment there first.

## Current state, measured on main at `bfe4d58`

- `apps/api` (Hono, D1). Routes for health, session probe, auth, waitlist (public, admin list, admin mail), credits, connections. One 480-line entry file. Domain folders for credits and connections.
- `apps/web` server routes. Copilot chat, generate-readme, review-pr. Agents evaluate. Knowledge ask and retrieve. Integrations for n8n and Dify (eight routes plus status). Templates sanitize. Publish check. Workflows test-run. Health.
- `apps/web` server modules. Gemini client with fallback chain, HTTP guards and rate limits, knowledge ranking, secret scanner, session verification by forwarding to the api, and a Workers filesystem stub.
- `packages/db`. Drizzle SQLite schema for auth, users, waitlist, credits, connections, workflows, steps, listings, reports, runs, step runs, workspaces, members, and invites. Only auth, credits, connections, and waitlist tables are read or written today. The rest are unused schema.
- Browser data layer. The former Firestore service is now a localStorage store with identical exports. Data does not survive a device change.
- Auth. Better Auth on the api with email and password, bearer plugin enabled. The web Worker verifies bearer tokens by forwarding them to the api session probe. Google sign-in does not exist yet.

## Two shapes considered

Shape A, chosen. One backend Worker. The api owns every server route and every D1 repository. The web Worker owns pages, assets, and the client bundle only. Shared pure modules move into the api. Each domain has one owner and one transport.

Shape B, rejected. Keep the web Worker as a backend-for-frontend with its own routes. It keeps two server codebases, the session forwarding hop, and duplicated guards. The api stays a partial backend forever. Nothing in the current product needs browser-origin server routes.

## Core data shapes first

Every phase below starts from these records. They already exist as Drizzle tables. Repository functions in the api are the only writers.

- Workspace. id, ownerId, name, description, license, visibility (private, unlisted, public), readme, defaultBranch, currentBranch, currentHeadCommit, createdAt, updatedAt.
- WorkspaceMember. workspaceId, uid, role (owner, maintainer, write, read), addedBy, addedAt, displayName, email.
- WorkspaceInvite. id, workspaceId, email, role, invitedBy, status (pending, accepted, revoked), createdAt, expiresAt.
- Workflow. id, ownerId, workspaceId, title, name, description, status (draft, published), visibility, version, timestamps. Steps are ordered rows with appId, actionId, nullable connectionId, config JSON, position.
- Listing. Workflow snapshot with sanitizedSteps JSON, requiredApps, category, tags, forkCount, status (published, unpublished).
- Run and StepRun. Run status and duration plus per-step previews with secrets redacted.
- KnowledgeDocument. New table needed. id, ownerId, workspaceId (nullable), title, summary, markdownContent, category, scope, isPublic, chunks JSON, timestamps.
- VaultSecret stays client side. The vault was zero-knowledge by design. It does not move to the server in this process.

Repository signature pattern, following the existing credits and connections modules:

```ts
listForUser(userId: string, filters?): Promise<Record[]>
getForUser(userId: string, id: string): Promise<Record | null>
createForUser(userId: string, input: CreateInput, profile?): Promise<Record>
updateForUser(userId: string, id: string, patch: UpdateInput): Promise<Record | null>
deleteForUser(userId: string, id: string): Promise<boolean>
```

Visibility rule for every read. Owner always reads. Members read by role. Public reads need no session. Unlisted reads need the id and no session. Mutations need owner or write role. Publish state changes need maintainer or owner.

## PR order and dependencies

| PR | Change | Depends on | May touch |
|---|---|---|---|
| PR1 | Move AI, knowledge, integrations, sanitize, publish-check, and test-run routes into the api | Nothing. Branches from main. | `apps/api/src/**`, `apps/web/src/features/**` call sites, `apps/api/scripts/smoke-test.sh`, `apps/api/package.json` |
| PR2 | Delete the moved routes and web server modules | PR1 | `apps/web/src/routes/api/**`, `apps/web/src/server/**`, `apps/web/vite.config.ts`, `apps/web/wrangler.toml` |
| PR3 | Workspace and workflow persistence on D1 | PR1 | `apps/api/src/workspaces/**`, `apps/api/src/workflows/**`, `apps/api/src/index.ts`, `apps/web/src/shared/platform/firestoreData.ts` transport |
| PR4 | Publish, share, listings, and public explore on the api | PR3 | `apps/api/src/listings/**`, `apps/web/src/features/repository/**`, `apps/web/src/features/explore/**`, `apps/web/src/features/landing/**` |
| PR5 | Members, invites, presence, activity, runs, agents, conversations, knowledge docs on D1 | PR3 | `apps/api/src/**` new modules, `packages/db/src/schema/**`, `apps/api/db/migrations/**`, `apps/web/src/shared/platform/firestoreData.ts` transport |
| PR6 | Auth completion. Google OAuth and password reset mail | PR1 | `apps/api/src/auth.ts`, `apps/api/wrangler.toml`, secrets only |
| PR7 | Realtime decision and cleanup | PR3, PR5 | Spike first, then `apps/api/src/realtime/**` only if Durable Objects win |

PR1 and PR2 are one migration in two landings. PR3 to PR5 can run in that order only. PR6 is independent of PR3 to PR5 and can land any time after PR1. PR7 waits for PR5.

## How each PR runs

1. Branch from main as `feat/backend-p1-*` and so on. One PR is one change with its own evidence.
2. Failing check first. Extend the smoke script or a unit test, watch it fail on the base, then land the fix on top in the same PR as separate commits.
3. No compatibility shims. When callers move, the old route is deleted in the same PR or the next one. No forwarding layers that outlive their phase.
4. Root gates before push. `bun run lint` and `bun run test` pass. Workers code also passes `wrangler deploy --dry-run`.
5. Merge in order. CI deploys the touched Worker. Verify the live URL with curl before starting the next PR.
6. Rollback is a revert. D1 migrations are forward-only, so every migration PR must run on a copy or staging database first and ship the down SQL in its description.

## PR1. Move server routes into the api

Depends on nothing.

Files. New modules under `apps/api/src/copilot/`, `apps/api/src/knowledge/`, `apps/api/src/integrations/`, `apps/api/src/templates/`, and `apps/api/src/workflows/` for test-run. The moved pure modules (gemini client, http guards, knowledge ranking, secret scanner) land in `apps/api/src/server/`. Web call sites switch from same-origin fetch to the api client.

- [ ] Extend the smoke script first. Copilot chat with a bearer token passes auth and reaches the handler. It fails on main today because the route is not on the api.
- [ ] Port routes with their guards intact. SSRF checks, redirect error, upstream timeouts, in-memory rate limits per user.
- [ ] Replace session forwarding with the native api caller. Same `VerifiedCaller` shape.
- [ ] Result you see. `POST /api/copilot/chat` on the api returns a model response or a classified provider error, never a session forwarding hop.
- [ ] Unit check. Root lint and root test pass.
- [ ] Live check. Against local wrangler dev, then production after merge. Sign up a fresh user, call copilot chat, knowledge ask, n8n test-connection with a bad URL (expect the SSRF refusal), and sanitize (expect a redaction).
- [ ] Perf check. Baseline first on main: 20 sequential health and balance requests against production, median latency recorded in the PR. Fail if median rises more than 50 percent or the api bundle grows more than 20 percent over 405 KiB gzip.

## PR2. Delete the web server layer

Depends on PR1.

Files. `apps/web/src/routes/api/**` except nothing. `apps/web/src/server/**` including the session forwarder and the Workers filesystem stub. Vite trace and inline config. Web wrangler vars for the api base stay, because the browser still calls the api.

- [ ] Delete the routes and modules. Update the route tree by building.
- [ ] Result you see. The web build has no server routes. Pages, landing, waitlist, and auth screens still render.
- [ ] Unit check. Root lint and root test pass.
- [ ] Live check. Deploy web. Curl `/`, `/waitlist`, `/sign-in`, and one app route. All return 200. Confirm no request hits the dead paths in the browser network log.
- [ ] Perf check. Web bundle gzip recorded in the PR. Fail if it grows versus the PR1 baseline. It should shrink.

## PR3. Workspace and workflow persistence

Depends on PR1.

Files. `apps/api/src/workspaces/` and `apps/api/src/workflows/` with repository modules. Index registrations. Web transport swap inside the data layer only. Callers do not change.

- [ ] Failing check first. Smoke creates a workspace through the api and reads it back with a second user getting 403.
- [ ] Implement CRUD for workspaces and workflows plus steps. Visibility forced private on create. Public upgrades only through PR4 endpoints.
- [ ] Swap the data layer transport from local storage to the api. Keep every export signature. Keep local storage as the offline cache only if a caller demonstrably needs it, otherwise delete it in this PR.
- [ ] Result you see. Create a workspace in one browser, sign in on another, and the workspace is there.
- [ ] Unit check. Repository tests against a local D1 per module, following the smoke pattern.
- [ ] Live check. Full flow on production after merge. Create workspace, add workflow with steps, reorder steps, reload, delete.
- [ ] Perf check. Baseline list latency on main is local storage, effectively zero. The honest gate is production list p95 under 500 ms for 100 rows. Fail above that.

## PR4. Publish, share, listings, public reads

Depends on PR3.

Files. `apps/api/src/listings/`. Publish check returns first, publish second, both scanned. Public explore and single-read endpoints use allowlist projections, never raw rows.

- [ ] Failing check first. Publish a workspace with a live-looking key in a step. Expect rejection with findings and no listing row.
- [ ] Implement publish, unpublish, share visibility changes, and public reads. Restore the publish button path in the repository view to the api endpoint.
- [ ] Result you see. Publish succeeds on clean content, the public URL resolves without a session, and the secret never appears in the listing payload.
- [ ] Unit check. Scanner tests already exist. Add listing repository tests.
- [ ] Live check. Publish, open the public link signed out, unpublish, confirm it 404s.
- [ ] Perf check. Public explore p95 under 500 ms in production. Fail above that.

## PR5. Collaboration and records

Depends on PR3.

Files. New api modules for members, invites, presence, activity, runs, agents, conversations, and knowledge docs. One migration for the knowledge docs table. Data layer transport swaps per module.

- [ ] Invite accept stays server-side and transactional. Invite acceptance keeps the old checks. The acceptor must own the invite email. Roles are owner, maintainer, write, and read.
- [ ] Presence and activity start as polling reads over D1. PR7 decides if that graduates.
- [ ] Result you see. Invite a second user by email, they accept, both see the shared workspace, presence updates within one poll interval.
- [ ] Unit check. Role matrix tests per endpoint: owner, maintainer, write, read, outsider.
- [ ] Live check. Two-user flow on production. Revoke an invite, confirm acceptance then fails.
- [ ] Perf check. Poll endpoint p95 under 300 ms. Fail above that, it gates the PR7 decision.

## PR6. Auth completion

Depends on PR1. Independent of PR3 to PR5.

Files. `apps/api/src/auth.ts` and Worker secrets. No schema change. Admin allowlist stays an environment secret list. No role column.

- [ ] Google provider on Better Auth with redirect URLs for `https://arvify.space` and the workers.dev hosts. Env vars `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` as secrets.
- [ ] Password reset hook sends through Resend from `hello@arvify.space`. The web reset form calls the api endpoint instead of reporting unconfigured.
- [ ] Result you see. Google sign-in completes and lands on `/app`. Password reset mail arrives and the link signs in.
- [ ] Unit check. Root test still passes. Smoke gains a get-session check for the OAuth callback shape only where testable without Google.
- [ ] Live check. Real Google sign-in on production in a browser. Reset flow end to end.
- [ ] Perf check. None. Config only. Fail if the auth bundle grows more than 10 percent.

## PR7. Realtime spike and cleanup

Depends on PR3 and PR5.

- [ ] Spike, timeboxed to one day. Compare 5-second polling against a Durable Object per workspace on two axes: freshness lag and writes per minute at ten collaborators. Record the number that decides it in the PR description.
- [ ] Implement the winner. Polling means tuned intervals and cache headers. Durable Objects mean one object per workspace with hibernation.
- [ ] Cleanup in the same PR. Delete the local storage transport, the filesystem stub if unused, and any forwarding code left from earlier phases.
- [ ] Result you see. Two browsers in one workspace see each other's presence within the decided lag.
- [ ] Unit check. Root gates pass.
- [ ] Live check. Two signed-in browsers, edit in one, watch the other.
- [ ] Perf check. The spike numbers are the gate. Fail if the shipped design misses the spike budget on either axis.

## Deployment process per phase

1. CI builds the touched Worker only, by path filter.
2. D1 migrations apply remote before the Worker deploys, in the same job, never after.
3. Secrets change through `wrangler secret put`. Values never enter git.
4. After deploy, curl the health endpoint and one authenticated route before calling the phase done.
5. Custom domain and origin variables change in wrangler.toml in the same PR as the code that needs them.

## Open items the plan does not settle

- Vault secrets stay client side by design. No phase moves them.
- Billing and credit purchases have no provider. The buy modal reports unavailable until one exists.
- The unused schema tables beyond this plan (reports, waitlist email on users) stay as-is.
