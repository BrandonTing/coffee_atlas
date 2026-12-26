# #15 · cf candidate · local evidence

Base `4ae12375d49ceca8ce4fc1ffa20881320ab99b67`, Linux, Node 26.15.1, pnpm 12.29.0, cf 1.2.0, Wrangler 4.171.0, Vite+ 1.9.0, Kit 3.1.1, adapter-cloudflare 8.0.2, Effect 4.1.2. Run `pnpm install --frozen-lockfile`, then `pnpm spike:cf` without account credentials on a POSIX host with ports 8805 and 8806 free.

## Migration result

Root `pnpm exec cf migrate --dry-run` took 1.30 s. It detected SvelteKit, `vp build` and output directory `build`, then stopped with “cf does not support SvelteKit projects yet.” The actual adapter writes to `.svelte-kit/cloudflare`. No root conversion was applied.

In a disposable plain package with a copy of wrangler.jsonc, `cf migrate --force` generated both TypeScript configs using the Wrangler bundler. Its automatic dependency installation picked cf 1.1.0 and Wrangler 4.176.0 and failed on pnpm build approvals. Discarded that install. The adapted configs under spike/worker use the pinned root binaries. cf checks for a package manifest and installed Wrangler in that directory. Registering a second workspace package broke Vite+ root build selection. Instead the runner copies the four project files to a temporary sibling and links the root dependencies. This also isolates local D1 state because cf dev rejects --persist-to.

## Local observations

Single wall-clock samples, including variable startup costs. No benchmark averaging.

| Command | Result |
| --- | --- |
| pnpm check:worker | 39.60 s including registry delays, 314.00 KiB / gzip 75.07 KiB |
| pnpm test tests/worker.spec.ts | 10.12 s, one HTTP control passed |
| cf build after adapter build | 1.82 s warm, delegated to Wrangler |
| cf deploy --dry-run | 1.76 s warm including rebuild, 28 asset files, 315.43 KiB / gzip 75.53 KiB |
| pnpm spike:cf | 19.49 s, two tests, config typecheck, app build, packaging (315.45 KiB / gzip 75.54 KiB), three HTTP runs and teardown passed |

The fixture entry delegates ordinary requests to the adapter's _worker.js. The runner checks the generated v1 manifest, bundle, ASSETS, D1, disabled stable and preview URLs, 2026-08-06 and nodejs_compat. It then runs cf dev three times sharing one state directory. SSR title, hashed CSS and fixture POST succeeded. A persistent owner and counters (PR 15 → 1, PR 16 → 1, PR 15 → 2) exercise isolation and continuity across config revisions. The extra dummy AI binding only switches a reported mode. There is no provider or inference. A dummy text marker is visible in CLI diagnostics. The HTTP checks reject its presence in HTML, CSS or fixture JSON. This does not test secret storage.

Effect brackets the temporary project. Each child process group receives SIGTERM after smoke, which cf logs as “Command cancelled”. Cleanup removes only the generated directory and checks absence twice. A manual SIGTERM after the first D1 smoke produced exit 1 (AbortError) and left no temporary directory. Hard kills can leave ignored spike/.local-* directories on a developer machine. Hosted runners discard local state. There is no persistent remote state or close-event cleanup to run in this prototype.

## Limits and gates

The inactive PR workflow template in spike/cf-spike.yml requires installation under .github/workflows by a workflow-authorized maintainer. The available OAuth grant lacked workflow scope and SSH authentication failed. The template is local emulation only, serialized, read-only, same repository and branch, gated by repository variable ATLAS_CF_ACTIONS_QUOTA_CHECKED=yes after checking Actions quota. It has not run. Config requires the local runner flag and rejects common Cloudflare credential variables. The runner only invokes deployment with --dry-run. Never use the fixture IDs for live deployment.

No account credentials or quota evidence. No remote operations. Before adding a live path, follow [the feasibility checks](deployment-feasibility.md) for Workers, D1, Access and Actions. Require verified pre-existing protection before exposure, deny bypasses, probe anonymous stable/alternate URLs and test phone and CI identities. No live provisioning, Access checks, cross-run ownership tracking, revision deployment, rollback, drift repair, interruption recovery or verified remote teardown. The dry run cannot establish these. No production recommendation follows from local packaging.

## Live follow-up · 2026-12-26

The separate remote runner supersedes the local-only limitation above. The original local config still refuses credentials. Use the same trusted checkout and protected state directory throughout. The fixed pr15 experiment requires an otherwise empty account, a pre-existing owner-only all_workers policy and sufficient free quota. It does not manage Access. Set CREDS to the absolute path of an ignored owner-only file defining CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN and ATLAS_ACCESS_EMAIL. Do not export these credentials into the app build.

```sh
pnpm build
node --env-file="$CREDS" spike/remote.mjs check
# Creates D1 and intentionally exits 15 after saving its ID and marker.
node --env-file="$CREDS" spike/remote.mjs interrupt
node --env-file="$CREDS" spike/remote.mjs apply a
node --env-file="$CREDS" spike/remote.mjs apply b
node --env-file="$CREDS" spike/remote.mjs rollback a
node --env-file="$CREDS" spike/remote.mjs verify a
node --env-file="$CREDS" spike/remote.mjs destroy
node --env-file="$CREDS" spike/remote.mjs destroy
```

- cf 1.2.0 created D1. After the controlled interruption the next process reused that database, built a separate Worker package without the token and ran cf deploy --prebuilt. A took 19.34 s excluding the app build, initial D1 creation and separately run HTTP verification. B took 16.57 s including verification. Timings differ in scope from Alchemy.
- Cloudflare routed 100% to version 1, then 2, then 1. The maintainer confirmed authenticated mobile rendering. Anonymous requests to the root, fixture and favicon redirected to Access. The tested version URL returned 404. The active version had the expected D1, assets, revision and dummy mode. A marker written directly via the D1 API survived update and rollback.
- Custom API checks caught the deliberate mismatch when verifying B after rollback. This does not establish built-in drift detection. The runner used Cloudflare REST calls for inventory, traffic rollback, SQL checks and deletion. Destruction took 2.98 s. A second destroy found zero Workers and databases. The account-wide policy remains.
- The ignored .cloudflare/atlas15.json checkpoint records ownership. Interruption before the checkpoint or loss of the file requires manual reconciliation. This test stopped after the checkpoint. It does not prove arbitrary crash recovery, live cross-PR isolation, authenticated fixture execution, CI teardown or billing. No paid features were enabled.
