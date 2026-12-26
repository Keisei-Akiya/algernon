# Workers Builds for Algernon

## Local setup and checks

Run commands from the repository root on `main` or this feature branch. Start `pnpm dev:api` in a separate terminal, then run the remaining checks in the first terminal:

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm dev:api
sh tooling/check-worker-response.sh
pnpm deploy:dry-run
pnpm run preview --dry-run
pnpm check
```

`mise.toml` and the root `package.json` pin pnpm to `12.29.0`. Workers Builds reads the exact `packageManager` version from the root `package.json`; `mise.toml` pins the local developer tool. Keep both values aligned. The frozen install uses `pnpm-lock.yaml` and fails if package manifests and the lockfile disagree.

The API package declares `cf` and the Cloudflare Vite plugin at exact versions. `cf` delegates build and dev to the installed Vite project. pnpm blocks dependency lifecycle scripts unless approved. The workspace allows only the existing `lefthook` script and `workerd`'s required `postinstall` (`node install.js`), which selects the platform runtime binary. Do not allow additional scripts without checking the package's lifecycle command and why it is needed.

`pnpm build` writes Cloudflare Build Output under `.cloudflare/output/v1/`. `pnpm dev:api` prints its local URL; the current default is `http://localhost:5173/`. The response check accepts a URL argument if the port changes:

```sh
sh tooling/check-worker-response.sh http://127.0.0.1:5173/
```

The check requires HTTP 200, a `text/plain` content type, and the exact body `algernon ok` with no trailing newline.

`pnpm deploy:dry-run` invokes `cf deploy --dry-run`. This builds and validates locally without uploading. `pnpm run preview --dry-run` invokes `cf previews deploy --dry-run`, which only parses the command and does not build or upload. Do not run `pnpm deploy` or `pnpm run preview` without `--dry-run` as part of local verification.

## Proposed Workers Builds settings

These are external dashboard settings to apply only after owner approval. No Cloudflare connection, setting, or deployment is changed by this repository setup.

| Setting                                             | Value                                                    |
| --------------------------------------------------- | -------------------------------------------------------- |
| Connect Worker                                      | Existing `algernon` Worker to this repository            |
| Production branch                                   | `main`                                                   |
| Root directory                                      | Repository root (`.`)                                    |
| Build environment variable                          | `SKIP_DEPENDENCY_INSTALL=1`                              |
| Build command                                       | `pnpm install --frozen-lockfile && pnpm run build`       |
| Deploy command                                      | `pnpm run deploy`                                        |
| Preview command                                     | `pnpm run preview` (enable only after separate approval) |
| Non-production branch builds and Preview deployment | Disabled until separately authorized                     |

Workers Builds normally installs dependencies automatically. Setting `SKIP_DEPENDENCY_INSTALL=1` disables that step so the Build command can install dependencies with the frozen lockfile before building. The root `packageManager: "pnpm@12.29.0"` selects the exact pnpm version for Workers Builds; the local `mise.toml` entry is not the remote pin. Keep the package manager field and lockfile at the repository root because the configured root directory is `.`. Cloudflare documents the skip variable and custom command behavior in [Skip dependency installation](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/#skip-dependency-install), and the tool versions and `packageManager` field in its [Workers Builds build image reference](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/#tools-and-languages).

For an approved setup, confirm the build image's Node version requirement against the pinned CLI and dependencies before enabling the build. Workers Builds supports selecting a tool version through its documented build environment variables when the default image version is unsuitable. Do not add secrets, bindings, or D1 resources for this Worker.

The `preview` script is a deliberate direct command for `cf previews deploy`; it is distinct from the production `deploy` script. A no-dry-run preview command uploads a Preview and is not part of local checks. Workers Builds branch/PR preview behavior must be configured and approved separately. After approval, verify the generated Preview URL and production URL with `sh tooling/check-worker-response.sh <URL>` and retain the build logs. The local dry runs do not prove external account settings or remote behavior.
