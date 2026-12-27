# Algernon

Algernon is an early-stage TypeScript monorepo for a topic-agnostic practice app. The planned application stack is SolidJS for the web app, Hono on Cloudflare Workers for the API, Cloudflare D1 for persistence, and Drizzle for schema access. Runtime packages are intentionally absent until application code needs them.

## Layout

- `apps/web` and `apps/api` are application entry points.
- `modules/practice` owns practice-domain code. `database` holds module schema; each capability belongs in `features/<feature-name>`.
- `platform/database` is for reusable database infrastructure, not module-owned schema.
- `tooling` contains repository checks.

The planned practice features are `get-question` and `submit-answer`. Empty directories are only tracked with `.gitkeep`; no application behavior is implemented yet.

## Local checks

Use the versions pinned in `mise.toml`, then run `pnpm install` and `pnpm check`. `pnpm check` includes unit/property tests and checks test, E2E, and Lean proof placement. Run `pnpm run e2e` to execute feature-local Playwright tests, and `pnpm run verify:formal` to build every module Lean project. Both commands fail when there are no targets. Lefthook runs focused checks before commits and the complete check before pushes. Run `pnpm run format` to apply formatting.

## Deliberately omitted

The source repository `yoru` has runtime and deployment-specific setup that is not meaningful for this empty scaffold. This repository therefore omits D1 migration tooling and migration files, Worker/Vite deployment configuration, deploy/preview scripts, generated Cloudflare bindings, oracle-gap checks, architecture-review automation, and app runtime dependencies. Add them with the first feature that needs them. No application secrets or data were copied.

The source tree uses a small number of general checks adapted from `yoru`: dependency boundaries, source-comment prohibition, and test placement. `no-hardcoded-text` is intentionally omitted because the scaffold has no UI or localization model yet.

## Manual issue delivery

Run a Temporal server and start `pnpm issue:delivery:worker`. Start or inspect one workflow with `pnpm issue:delivery start <issue>`, `pnpm issue:delivery status <issue>`, then submit an event JSON file with `pnpm issue:delivery submit <issue> <event.json>`. This is read-only against GitHub; `gh` verifies the issue/PR state and the operator performs all GitHub writes outside this tool. Workflow IDs are stable per issue and cannot be reused after completion. Set `TEMPORAL_ADDRESS` to override `localhost:7233`. Run the real Temporal E2E suite with `pnpm issue:delivery:e2e`.
