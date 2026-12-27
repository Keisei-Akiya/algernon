# Algernon

Algernon is an early-stage TypeScript monorepo for a topic-agnostic practice app. The planned application stack is SolidJS for the web app, Hono on Cloudflare Workers for the API, Cloudflare D1 for persistence, and Drizzle for schema access. Runtime packages are intentionally absent until application code needs them.

## Layout

- `apps/web` and `apps/api` are application entry points.
- `modules/practice` owns practice-domain code. `database` holds module schema; each capability belongs in `features/<feature-name>`.
- `platform/database` is for reusable database infrastructure, not module-owned schema.
- `tooling` contains repository checks.

The planned practice features are `get-question` and `submit-answer`. Empty directories are only tracked with `.gitkeep`; the API currently returns a fixed response as a Worker deployment scaffold, but no practice behavior is implemented yet.

## Deployment and D1

`pnpm run deploy` applies `modules/practice/database/migrations` to `algernon-db` before deploying production. `pnpm run preview` applies the same migrations to the separate `algernon-db-preview` database before creating a Worker preview. Configure both databases in Cloudflare first. The Workers Builds API token needs D1 Edit permission as well as the permissions required to deploy Workers.

The fictional practice data is in `modules/practice/database/fictional-seed.sql`. Local development seeds it with `pnpm run db:seed:local`. To seed a remote database once, run `cf d1 query "$D1_DATABASE_ID" --sql "$(cat modules/practice/database/fictional-seed.sql)"` from the repository root after setting `D1_DATABASE_ID` to the target database UUID. This seed is idempotent. Deployment does not run it.

## Local checks

Use the versions pinned in `mise.toml`, then run `pnpm install` and `pnpm check`. `pnpm check` includes unit/property tests and checks test, E2E, and Lean proof placement. Run `pnpm run e2e` to execute feature-local Playwright tests, and `pnpm run verify:formal` to build every module Lean project. Both commands fail when there are no targets. Lefthook runs focused checks before commits and the complete check before pushes. Run `pnpm run format` to apply formatting.

## Deliberately omitted

The source repository `yoru` has runtime and deployment-specific setup that is not meaningful for this scaffold. This repository omits generated Cloudflare bindings, oracle-gap checks, architecture-review automation, and app runtime dependencies. No application secrets or data were copied.

The source tree uses general checks adapted from `yoru` for dependency boundaries, source-comment prohibition, and test placement. `no-hardcoded-text` is omitted because the scaffold has no UI or localization model yet.

## Manual issue delivery

Start `pnpm issue:delivery:server`, then `pnpm issue:delivery:worker`. Use `pnpm issue:delivery start <issue>`, `status <issue>`, and `submit <issue> <event.json>`.

![Issue delivery の進行](docs/issue-delivery.svg)

GitHub is read-only here; the operator performs all writes. Set `TEMPORAL_ADDRESS` to override `localhost:7233`. Run the real Temporal E2E suite with `pnpm issue:delivery:e2e`.
