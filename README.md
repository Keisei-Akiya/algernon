# Algernon

Algernon is a smartphone-first certification study app. Its Solid 2 client opens on a D1-backed learning-field tree, where you can add or edit exams and start the sample question flow. The API runs on Cloudflare Workers with Hono and Drizzle.

## Layout

- `apps/web/src` composes the Solid 2 client; `apps/api` owns the single Worker entry, Vite configuration, and SPA HTML entry.
- `modules/exam`, `modules/concept`, and `modules/practice` own domain features. Each feature's client UI lives in `features/<feature-name>/client`; module entry files are the only application-facing imports.
- `platform/ui` owns reusable UI primitives and the Solarized design tokens; it contains no business logic.
- `tooling` contains repository checks and local D1 setup.

The field tree and exam rows read catalog data from D1 through the catalog API; selecting a field includes exams assigned to that field or any descendant. Exam detail pages show a CASE curriculum map when one is registered, and a map-shaped placeholder otherwise. The curriculum API is `GET /api/exams/<exam-id>/curriculum`; the E資格 CASE syllabus is seeded by migration `0004_curriculum.sql`. The quiz accepts a choice and reason. Results show the submitted reason and answer explanation.

## Deployment and D1

`pnpm run deploy` applies `modules/practice/database/migrations` to `algernon-db` before deploying production. `pnpm run preview` applies the same migrations to the separate `algernon-db-preview` database before creating a Worker preview. Catalog providers, fields, hierarchy closure rows, exams, and exam-field memberships are seeded by the ordered migrations in that directory. Migration `0002_business_field.sql` adds ビジネス and moves 会計, 金融, and マネジメント beneath it without changing exam-field assignments or exam typings. Migration `0003_architecture_devops.sql` adds アーキテクチャ and DevOps (under 開発), adds GH-100 and SC-500, and moves GH-200 to DevOps. Local development and browser E2E apply every migration in the same directory before seeding fictional practice questions. Configure both databases in Cloudflare first. The Workers Builds API token needs D1 Edit permission as well as the permissions required to deploy Workers.

The fictional practice data is in `modules/practice/database/fictional-seed.sql`. Local development seeds it with `pnpm run db:seed:local`. To seed a remote database once, run `cf d1 query "$D1_DATABASE_ID" --sql "$(cat modules/practice/database/fictional-seed.sql)"` from the repository root after setting `D1_DATABASE_ID` to the target database UUID. This seed is idempotent. Deployment does not run it.

## Local checks

Use the versions pinned in `mise.toml`, then run `pnpm install` and `pnpm check`. `pnpm check` includes unit/property tests and checks test, E2E, and Lean proof placement. Run `pnpm run e2e` to execute feature-local Playwright tests, and `pnpm run verify:formal` to build every module Lean project. Both commands fail when there are no targets. The drawer contains the field tree link and a settings gear. Open Settings to choose Solarized Light or Dark. An unchosen theme follows the operating system, and a selected theme is saved across reloads. Lefthook runs focused checks before commits and the complete check before pushes. Run `pnpm run format` to apply formatting.

## Catalog data

`GET /api/catalog` reads providers, fields, and exams from D1. Fields include their immediate `parent`; exams include their direct field IDs. `GET /api/catalog?field=<field-id>` returns exams assigned to that field or any descendant, resolved by `field_closure`. `POST /api/exams` creates an exam, and `PUT /api/exams/<id>` updates its provider, name, optional code, selected fields, and acquired status. The field tree lets you add an exam with the selected field prechecked or edit an exam from its expanded row. The catalog seed is a public baseline and initializes every `acquired` value to `0`.

## Deliberately omitted

The source repository `yoru` has runtime and deployment-specific setup that is not meaningful for this scaffold. This repository omits generated Cloudflare bindings, oracle-gap checks, architecture-review automation, and app runtime dependencies. No application secrets or data were copied.

The source tree uses general checks adapted from `yoru` for dependency boundaries, source-comment prohibition, and test placement. `no-hardcoded-text` is omitted because the scaffold has no UI or localization model yet.

## Manual issue delivery

Start `pnpm issue:delivery:server`, then `pnpm issue:delivery:worker`. Use `pnpm issue:delivery start <issue>`, `status <issue>`, and `submit <issue> <event.json>`.

![Issue delivery の進行](docs/issue-delivery.svg)

GitHub is read-only here; the operator performs all writes. After `final-checked`, the Worker removes the merged PR's local branch and its worktree, and records the outcome in `cleanup`. It keeps them when the local head differs from the merged head or the worktree has uncommitted files. Run the Worker from the main checkout. Set `TEMPORAL_ADDRESS` to override `localhost:7233`. Run the real Temporal E2E suite with `pnpm issue:delivery:e2e`.
