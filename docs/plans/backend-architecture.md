# Backend architecture

Companion to [backend-structure.md](./backend-structure.md). That document
sequences the work in PRs. This document fixes the shapes those PRs build
to. No implementation happens against a different shape without amending
this file first.

## Two candidate shapes

Shape A, vertical slices, chosen. One module folder per domain. Each
folder owns its routes, service, repository, and schemas. State has one
owner per domain. Callers import types from the owning module only.

Shape B, horizontal layers, rejected. Global routes, services, and
repositories folders. Every feature touches three folders. The credits
and connections modules already grew as slices. Horizontal layers would
force a rewrite of working code for no behavior gain.

## Module tree

```text
apps/api/src/
  index.ts                 composition root only. Wiring, middleware, mounts.
  lib/
    env.ts                 typed Bindings. The only place env is read.
    errors.ts              AppError union and the onError mapper.
    http.ts                json helpers, correlation ids, rate limiters.
    validate.ts            zod parse helper. Boundary parsing lives here.
  auth/
    index.ts               Better Auth instance, caller resolution.
    middleware.ts          requireCaller, requireAdmin as middleware.
  credits/                 existing. Refactored to this shape in PR1.
    routes.ts  service.ts  repository.ts  schemas.ts
  connections/             existing. Refactored to this shape in PR1.
    routes.ts  service.ts  repository.ts  schemas.ts
  waitlist/                extracted from index.ts in PR1.
    routes.ts  repository.ts  schemas.ts  mail.ts
  copilot/                 PR1. chat, generate-readme, review-pr.
    routes.ts  service.ts
  knowledge/               PR1. ask, retrieve, ranking.
    routes.ts  service.ts  rank.ts
  integrations/            PR1. n8n and dify subfolders, one file per route.
  templates/               PR1. sanitize.
  publish/                 PR4. check moves in PR1, publish and listings in PR4.
  workspaces/              PR3. routes, service, repository, schemas.
  workflows/               PR3. routes, service, repository, schemas.
  collab/                  PR5. members, invites, presence, activity.
  records/                 PR5. runs, agents, conversations, knowledge docs.
  shared/
    gemini.ts              client factory and fallback runner. From web PR1.
    guard.ts               SSRF url guard. From web PR1.
    scanner.ts             secret scanner and redactor. From web PR1.
```

`apps/web` keeps pages, components, and client services. It owns no
server modules after PR2. The filesystem stub and the session forwarder
die in PR2.

## Environment typing

One typed Bindings interface. No inline casts like
`c.env as { WEB_ORIGIN?: string }` anywhere else in the codebase.

```ts
export interface Bindings {
  DB: D1Database;
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL: string;
  WEB_ORIGIN: string;
  CONNECTIONS_ENCRYPTION_KEY: string;
  ADMIN_EMAILS?: string;
  RESEND_API_KEY?: string;
  MAIL_FROM?: string;
}

export type AppEnv = {
  Bindings: Bindings;
  Variables: {
    caller: VerifiedCaller;
    db: Database;
    requestId: string;
  };
};
```

Middleware reads `c.env.DB` once per request and sets `db` on the
context. The global mutable binding in `packages/db` is deleted. Workers
have one binding per request context, and tests construct their own
database without touching module state.

## Errors as data

Services never return error strings. They return typed results or throw
one typed error. The composition root maps errors to HTTP exactly once.

```ts
export type AppError =
  | { kind: 'not_found'; resource: string }
  | { kind: 'forbidden' }
  | { kind: 'validation'; issues: string[] }
  | { kind: 'insufficient_credits'; balance: number }
  | { kind: 'mail_not_configured' }
  | { kind: 'provider'; provider: string; status: number };
```

Routes translate domain outcomes to status codes through this union.
Error response bodies keep the current wire shape
(`{ ok: false, error: string }`) so the web client does not change.

## Validation at the boundary

One validator library for the api: zod. Add it in PR1.

- Every POST, PATCH, and PUT body parses through an exported schema in
  the owning module `schemas.ts`. A parse failure is a 400 with issues.
- Hand-rolled `typeof` checks and `str()` helpers are deleted as each
  module lands. No module keeps both styles.
- Length caps live in the schema (`z.string().max(128)`), not in route
  conditionals scattered after parsing.
- Query parameters parse through schemas too. Pagination is one shared
  schema: `limit` clamped 1 to 100, `offset` at least 0.

## Domain shapes

Types are derived from the Drizzle schema, never redeclared by hand.
Each repository exports its row and insert types next to the domain DTO,
which is the wire shape. The DTO is a `Pick` or `Omit` of the row, so a
schema change that breaks the wire shape fails typecheck in one place.

```ts
import type { workspaces } from '@arvify/db/schema/workspaces';

export type Visibility = (typeof workspaces.$inferSelect)['visibility'];

export interface WorkspaceDto {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  license: string;
  visibility: Visibility;
  readme: string;
  defaultBranch: string;
  currentBranch: string;
  currentHeadCommit: string | null;
  createdAt: string;
  updatedAt: string;
}
```

Rules for every module:

- String unions come from the column enum values. No new string unions
  for values the database already constrains.
- Nullable database columns are `| null` in types. Never optional
  properties. Optional is reserved for request inputs.
- Timestamps travel as ISO strings on the wire and in DTOs. Date objects
  never cross a module boundary.
- JSON columns (step config, chunks, sanitized steps) get a named type
  and a zod schema. `Record<string, unknown>` is allowed only at the
  storage edge inside the repository, never in services or routes.

## Repository pattern

Repositories are factories over the injected database. No module-level
singletons, no globals.

```ts
export interface WorkspaceRepository {
  listForUser(userId: string, filters: ListFilters): Promise<WorkspaceDto[]>;
  getById(id: string): Promise<WorkspaceDto | null>;
  create(input: NewWorkspace): Promise<WorkspaceDto>;
  update(id: string, patch: WorkspacePatch): Promise<WorkspaceDto | null>;
  delete(id: string): Promise<boolean>;
}

export function createWorkspaceRepository(db: Database): WorkspaceRepository {
  return { /* drizzle queries */ };
}
```

- Services depend on the repository interface, not on Drizzle.
- Authorization lives in the service. Repositories assume the caller was
  checked and encode scoping in every query anyway (owner or member), so
  a missing check in a new route cannot leak rows.
- The credits ledger keeps its current service shape. It already matches
  this pattern once the database arrives by injection instead of import.

## Route registration

Each module exports one function. The composition root mounts them.

```ts
// credits/routes.ts
export function creditsRoutes(): Hono<AppEnv> {
  const routes = new Hono<AppEnv>();
  routes.use(requireCaller());
  routes.get('/balance', (c) => { /* ... */ });
  return routes;
}

// index.ts
app.route('/api/credits', creditsRoutes());
```

- `requireCaller()` and `requireAdmin()` are middleware factories. No
  per-handler guard boilerplate.
- No handler reads `c.req.json()` raw. Handlers read the parsed body the
  validator attached.
- Handlers stay thin: parse, call service, map result. Business rules
  live in the service and are unit-testable without HTTP.

## Shared client types

The web app imports response types from the api, never copies them.

- `apps/api/package.json` gains an exports entry for `./types` pointing
  at a types-only module that re-exports every DTO.
- Web client services import with `import type`. Type-only imports are
  erased at build time, so the web bundle never pulls api code.
- `verbatimModuleSyntax` in both tsconfigs enforces this. Value imports
  of types become compile errors instead of runtime surprises.

## TypeScript configuration

Both apps and the db package share one bar:

- `strict: true` (already set), plus `noUncheckedIndexedAccess: true`
  and `verbatimModuleSyntax: true` from PR1 onward.
- `exactOptionalPropertyTypes` stays off. Drizzle insert types use
  optional keys for defaulted columns, and forcing exactness buys little
  here. Revisit only if a real bug traces to an absent-versus-undefined
  mixup.
- No `any`. No `as` casts outside three sanctioned spots: the drizzle
  adapter schema map, JSON parse results behind a zod schema, and test
  fixtures. Each cast gets a one-line comment saying why the boundary
  makes it safe.
- No parameter properties, no enums, no namespaces. String unions and
  const objects only. Nothing in the backend needs runtime TS syntax
  beyond plain functions and classes for the error type.
- Catch variables are `unknown`. Narrow with `instanceof` or a typed
  guard. Never cast a catch variable to an error shape.
- Return types on exported functions are explicit. Inference is for
  locals and closures inside one function.

## Refactor order inside PR1

1. `lib/env.ts`, `lib/errors.ts`, `lib/validate.ts` land first with unit
   tests.
2. Credits and connections refactor to the shape. Their smoke checks
   must stay green through the refactor, unchanged.
3. Waitlist extracts from `index.ts` into its module.
4. Copilot, knowledge, integrations, templates, and publish-check port
   in already shaped correctly. No ported code keeps web-era patterns.

## What good looks like at the end

- `apps/api/src/index.ts` is under 150 lines: wiring only.
- Every module answers three questions from its folder alone. What
  routes exist. What data it owns. What it refuses.
- A new domain is one folder, one mount line, one smoke section.
- Deleting a domain is deleting one folder and one mount line.
