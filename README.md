# Algernon

Algernon is a smartphone-first certification study app. Its Solid 2 client serves a learning-target list, an ontology-backed learning-field tree, a question flow backed by Cloudflare D1, and answer results. The API runs on Cloudflare Workers with Hono and Drizzle.

## Layout

- `apps/web/src` composes the Solid 2 client; `apps/api` owns the single Worker entry, Vite configuration, and SPA HTML entry.
- `modules/exam`, `modules/concept`, and `modules/practice` own domain features. Each feature's client UI lives in `features/<feature-name>/client`; module entry files are the only application-facing imports.
- `platform/ui` owns reusable UI primitives and the Solarized design tokens; it contains no business logic.
- `tooling` contains repository checks and local D1 setup.

The app uses the real question API for quiz and results. The concept map is a fixture in the concept module; concept filtering is not connected to the question data. AI grading is not implemented (#36), so results show a pending notice and the learner's submitted reason without inventing a grade.

## Deployment and D1

`pnpm run deploy` applies `modules/practice/database/migrations` to `algernon-db` before deploying production. `pnpm run preview` applies the same migrations to the separate `algernon-db-preview` database before creating a Worker preview. Configure both databases in Cloudflare first. The Workers Builds API token needs D1 Edit permission as well as the permissions required to deploy Workers.

The fictional practice data is in `modules/practice/database/fictional-seed.sql`. Local development seeds it with `pnpm run db:seed:local`. To seed a remote database once, run `cf d1 query "$D1_DATABASE_ID" --sql "$(cat modules/practice/database/fictional-seed.sql)"` from the repository root after setting `D1_DATABASE_ID` to the target database UUID. This seed is idempotent. Deployment does not run it.

## Local checks

Use the versions pinned in `mise.toml`, then run `pnpm install` and `pnpm check`. `pnpm check` includes unit/property tests and checks test, E2E, and Lean proof placement. Run `pnpm run e2e` to execute feature-local Playwright tests, and `pnpm run verify:formal` to build every module Lean project. Both commands fail when there are no targets. The learning-target and field screens share a left drawer; open Settings from its bottom-right gear to choose Solarized Light or Dark. An unchosen theme follows the operating system, and a selected theme is saved across reloads. Lefthook runs focused checks before commits and the complete check before pushes. Run `pnpm run format` to apply formatting.

## Add an exam

Edit `ontology.ttl` and add one `owl:NamedIndividual` in the existing exam-list order. Set `rdfs:label`, a declared provider reference, and `:sample`. Add `:code` only when the exam has a code. Add field types only when the ontology already defines a known field relationship.

Declare a new provider as an `:ExamProvider` individual. Its position in the provider declarations sets the filter-button order. Then reference that individual from each exam.

```turtle
:providerAzure a owl:NamedIndividual , :ExamProvider ;
    rdfs:label "Azure"@en .

:AZ-900 a owl:NamedIndividual , :クラウド ;
    rdfs:label "Azure Fundamentals"@ja ;
    :provider :providerAzure ;
    :code "AZ-900" ;
    :sample true .
```

Run `turtle-lsp check ontology.ttl`, then open a PR. The build derives the exam list, provider filters, and field tree from this file. Deploy the merged change to publish it. The build fails when an exam lacks a label or provider, references an undeclared provider or field, or the field hierarchy contains a cycle.

## Deliberately omitted

The source repository `yoru` has runtime and deployment-specific setup that is not meaningful for this scaffold. This repository omits generated Cloudflare bindings, oracle-gap checks, architecture-review automation, and app runtime dependencies. No application secrets or data were copied.

The source tree uses general checks adapted from `yoru` for dependency boundaries, source-comment prohibition, and test placement. `no-hardcoded-text` is omitted because the scaffold has no UI or localization model yet.

## Manual issue delivery

Start `pnpm issue:delivery:server`, then `pnpm issue:delivery:worker`. Use `pnpm issue:delivery start <issue>`, `status <issue>`, and `submit <issue> <event.json>`.

![Issue delivery の進行](docs/issue-delivery.svg)

GitHub is read-only here; the operator performs all writes. Set `TEMPORAL_ADDRESS` to override `localhost:7233`. Run the real Temporal E2E suite with `pnpm issue:delivery:e2e`.
