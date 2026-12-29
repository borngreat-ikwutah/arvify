# Arvify — Product Requirements Document (extracted)

> Reconstructed 2026-12-29 from the codebase and merged PRs #1–#11, because no
> source PRD was committed to the repository. Section numbers (§) below match
> the references used in code comments and PR descriptions. Treat this as the
> extracted baseline, not the original authoring document.

## 1. Overview

Arvify is a collaborative engineering platform for AI automation teams. It lets
users version-control workflows from tools such as Make, n8n, Zapier, and Dify
with semantic, node-level diffs; manage role-based workspace access; enforce
server-side secret scanning before anything is published; ground AI agents
with repository and team Knowledge Base runbooks; and store credentials in a
zero-knowledge vault.

## 2. Goals

- Build AI workflows in plain English and convert them between automation tools.
- Share workflows without sharing API keys or other secrets.
- Give teams safe, reviewable, rollback-able workflow history.
- Monetize AI usage through a metered credits system.

## 3. Users

- **Builders** — create, convert, and run automations.
- **Workspace owners/maintainers** — control visibility, members, and publishing.
- **Viewers/readers** — consume shared workflows and knowledge docs.
- **Guests** — use the app locally in guest mode; sign-in syncs work online.

## 4. Core features

### 4.1 Landing and marketing site
Simple, full-bleed landing at `/` (hero, how-it-works, convert, safe sharing,
builder apps, marketplace, credits, FAQ), with the builder app at `/app`.
Authentication pages: `/sign-in`, `/sign-up`, `/forgot-password` (Google and
email/password via Firebase Auth; guest continuation preserved).

### 4.2 Workspaces and autoships (PRD §9 collaboration model)
Workspaces with owner/maintainer/writer/reader roles, email invites with a
verified-email accept transaction, presence and activity feeds, and public
explore listings.

### 4.3 Workflow repository and version control
Git-style repository per workspace: file tree, blobs, commits, branches,
pull-request diffs at node level, semantic workflow diffs, fork/clone, and
publish/share flows gated on a full-workspace secret scan.

### 4.4 Builder apps and integrations
Connectors for n8n and Dify (test connection, fetch workflows/apps, deploy,
execute, import DSL). All outbound fetches are SSRF-guarded (literal private/
internal host blocking, `redirect: 'error'`, path-segment encoding).

### 4.5 AI copilot, agents, and knowledge (PRD §8.5-adjacent)
Gemini-backed chat, PR review, README generation, agent evaluation, and a
Knowledge Base with chunking/retrieval grounded in workspace runbooks.
Per-user rate limiting (30/min per verified UID). All AI routes require a
Firebase bearer token.

### 4.6 Developer vault
Zero-knowledge, per-account encrypted secret storage in the client app, with
audit logging and a master-password canary.

### 4.7 Marketplace
Public explore, listings with sanitized publish-time snapshots, templates,
and fork-into-workspace flows. Public responses are allowlisted and redacted.

### 4.8 Credits ledger (PRD §11)
Append-only Postgres ledger; balance is always `sum(amount)` over entries.
Welcome bonus (+50 once per user) and daily refill (top up to 50, once per
UTC day) via idempotency keys (`welcome:<uid>`, `refill:<uid>:<yyyy-mm-dd>`).
Spends are transactional, checked against balance in the same transaction,
idempotent, and return 402 on insufficient credits. No editable balance column.

### 4.9 Saved connections (PRD §8.5/§9)
Owner-scoped CRUD for external-tool credentials. Secrets are stored only as
AES-256-GCM ciphertext (`v1.<iv>.<authTag>.<ciphertext>`, fresh IV per write)
keyed by `CONNECTIONS_ENCRYPTION_KEY` (32-byte hex/base64). APIs expose masked
last-4 previews only. Missing/invalid key or database fails closed with 503;
plaintext is never stored or returned.

## 5. Data model (Postgres via Drizzle, 13 tables)

| Domain | Tables |
|---|---|
| Users | `users` (Firebase UID is PK), `waitlist_entries` |
| Marketplace | `workflows`, `workflow_steps`, `listings`, `reports` |
| Credentials | `connections` (ciphertext-only + masked previews) |
| Execution | `runs`, `step_runs` |
| Credits | `credit_transactions` (append-only, unique idempotency key) |
| Collaboration | `workspaces`, `workspace_members`, `workspace_invites` |

Invariants: enums for closed value sets (run status, trigger type, credit
type, listing category, workspace roles); `workflow_steps.connection_id` is
nullable so forks/exports never carry connections; `listings.sanitized_steps`
stores the secret-scanned publish-time snapshot.

Firebase Auth remains the identity provider; Firestore holds client-synced
workspace/workflow documents; Postgres owns product data (credits, connections,
runs, listings).

## 6. API surface

- **Web (TanStack Start server routes)**: copilot, knowledge, agents,
  integrations (n8n/Dify), publish/share, invites, public explore, health —
  plus the original credits/connections routes being migrated out.
- **API service (Hono, `apps/api`)**: `/api/health`, `/api/credits/*`
  (balance, transactions, spend), `/api/connections/*` (CRUD).
- Conventions: auth-gated with Firebase bearer tokens (401), rate limits (429),
  generic upstream errors with `correlationId` (never raw upstream passthrough),
  allowlisted public responses.

## 7. Security requirements

- SSRF guards on all outbound fetches; no silent redirects to internal hosts.
- Server-side secret scanning (formats, sensitive-key heuristics, JSON/text
  redaction) before publish and on public reads.
- Firestore rules: server-only membership changes, owner-continuity pins,
  scoped public reads, self-only profile reads.
- Transactional authorization for share/publish (no TOCTOU windows).
- Secrets encrypted at rest; fail-closed configuration (503, never plaintext).

## 8. Non-functional requirements

- TypeScript end to end; `lint` = typecheck, `test` = behavior suites.
- Tailwind CSS v4 only for styling (see `AGENTS.md`).
- Lazy DB initialization so the app boots without `DATABASE_URL` configured.
- Environment: `GEMINI_API_KEY`, `DATABASE_URL`, `CONNECTIONS_ENCRYPTION_KEY`,
  `APP_URL` (see `apps/web/.env.example`).

## 9. Architecture (monorepo)

Turborepo + Bun workspaces:

- `apps/web` — TanStack Start frontend (UI + remaining server routes).
- `apps/api` — Hono backend service (credits, connections; more routes migrate here).
- `packages/db` — shared Drizzle schema and Postgres client.

## 10. Out of scope / roadmap

- Live Postgres verification and Stripe purchases.
- Charging AI routes through the credits ledger from the client UI.
- Migrating remaining web server routes (copilot, integrations, publish,
  knowledge) into the Hono API; deleting the web copies once cut over.
- Distributed/persistent rate limiting; LLM-based secret detection.
