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

The source repository `yoru` has runtime and deployment-specific setup that is not meaningful for this empty scaffold. This repository therefore omits D1 migration tooling and migration files, generated Cloudflare bindings, oracle-gap checks, architecture-review automation, and app runtime dependencies. Worker/Vite configuration and deploy/preview scripts are documented in [Workers builds](docs/workers-builds.md). Add the remaining omitted setup with the first feature that needs it. No application secrets or data were copied.

The source tree uses a small number of general checks adapted from `yoru`: dependency boundaries, source-comment prohibition, and test placement. `no-hardcoded-text` is intentionally omitted because the scaffold has no UI or localization model yet.
