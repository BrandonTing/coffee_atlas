# #15 · Alchemy candidate (Balanced)

Base `4ae12375d49ceca8ce4fc1ffa20881320ab99b67` on `spike/deploy-alchemy`.
Node 26.15.1, pnpm 12.29.0. Run `pnpm install --frozen-lockfile` then
`pnpm run test:alchemy` from the root with no cloud credentials.
Run the Wrangler control separately because both builds write .svelte-kit.

## Local evidence

The three tests passed in 18.19 s including 10.33 s for the stack. Newly
compiled stacks read temporary filesystem state on updates and both destroys
in the same process. Temporary storage is removed on normal exit.


- Alchemy core, Cloudflare and frontend-frameworks 2.0.0-beta.85 support
  Effect 4.1.2. Beta.88 requires ~4.2.0. Pin platform-node and override
  sql-d1 to 4.1.2 to avoid its 4.2.1 peer requirement. Miniflare
  5.20261201.0-beta matches Wrangler's installed emulator. Five direct
  development dependencies added. `pnpm peers check` clean.
- [Stack test](../../spike/stack.test.mjs) evaluates real Cloudflare
  providers in dev mode, denies Effect HTTP, checks local plan rows before
  apply, and disables both workers.dev URL classes. Stage pr15 names
  atlas-alchemy-pr15 and its -fixture D1. No external route. Updates to
  dummy and back to deterministic plan Worker updates and D1 no-ops.
  Destroy plans two deletes, then zero. The scoped dev server uses Node SSR.
- [Runtime test](../../spike/runtime.test.mjs) separately runs the Alchemy
  SvelteKit build with Vite+ 1.9.0 / core 8.4.0 and Kit 3.1.1. The spike
  omits adapter-cloudflare during injection. Alchemy emits server/index.js
  plus chunks and .svelte-kit/cloudflare assets. Workerd loads those modules
  with ASSETS, 2026-08-06 and nodejs_compat. SSR title and hashed CSS pass.
  The dummy value stays out of HTML, CSS and the POST response. Two local
  D1 IDs share a temporary storage root. Counters A1, B1, A2, A3 show
  isolation and persistence through binding changes. Mode is a configuration
  probe only. No AI call or revision rollback was attempted.
- Red checks included missing preview validation, missing generated entry
  and a 404 fixture. A 403 POST required a same-origin request. The Worker
  control on this candidate passed `pnpm run check:worker` (7.01 s, 29
  assets, 75.52 KiB gzip) and `pnpm test tests/worker.spec.ts` (9.47 s).
  `pnpm run check` and lint passed. Mobile browser tests omitted.

## Blocked and intentionally disabled

[Actions template](../../spike/actions.yml) serializes local reenactments on
disposable runners. It is inactive and untested. No Actions minutes or
account quotas verified. No deployment entrypoint, credentials, Access
configuration or cloud state bootstrap. Disabled URL declarations alone
cannot prove first-exposure privacy. The provider reconciles subdomain
settings separately from script upload. Require verified prior protection
before a live trial. Follow the [feasibility checklist](deployment-feasibility.md)
for Access, Free quotas, state Worker, Durable Object and Secrets Store.
Keep credentials isolated from PR builds. Phone and service-token access,
anonymous and alternate-host denial, cloud planning, fresh runner recovery,
remote cleanup, cancellation, drift, fault injection and $0 remain unverified.
Do not use this branch to deploy.

## Learning Gate

A passing dev lifecycle can miss a broken production bundle. The stack
test checks resource transitions while the runtime test loads the actual
generated modules in workerd. Testing only through the dev server would
save a build but exercise Node SSR. In the runtime test, which assertion
would fail if both PRs accidentally reused the same D1 identity?

## Remote follow-up · 2026-12-26

This supersedes the local-only limitation above for manual runs. The Actions template remains inactive. The live runner fixes the stage at pr15, uses local filesystem state and refuses unrelated Workers or D1 databases. It checks for one account-wide owner-only Access policy before deploying. This is an isolated experiment. The runner never creates or removes that account policy. Keep the same protected local state directory until teardown.

Run from the repository root with Node 26, the pinned dependencies and a private, ignored .env.alchemy.local containing CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN and ATLAS_ACCESS_EMAIL. Check current quotas first. Keep provider logs private. Commands below change live infrastructure, except plan and verify.

```sh
umask 077
node --env-file=.env.alchemy.local spike/remote.mjs plan
node --env-file=.env.alchemy.local spike/remote.mjs apply
node --env-file=.env.alchemy.local spike/remote.mjs apply dummy
node --env-file=.env.alchemy.local spike/remote.mjs verify dummy
node --env-file=.env.alchemy.local spike/remote.mjs destroy
```

- Started with zero Workers and databases. Initial apply took 26.7 s. Anonymous requests to the root, fixture and favicon redirected to Access. The version URL returned 404. The maintainer signed in on a phone and confirmed the styled home page. No live AI calls.
- Wrote a marker through the D1 API. Updating the mode took 17.3 s and planned a Worker update with a D1 no-op. The marker survived the update and rollback. An owner-authenticated fixture POST and live cross-preview isolation remain untested.
- Used the Cloudflare deployments API to route 100% of traffic from version 2 (dummy) back to version 1 (deterministic). Alchemy still planned no changes for dummy. The script settings endpoint also reported dummy. Inspecting the active deployment and its version bindings distinguished them. The verify command passed for deterministic and correctly failed for dummy. It also checks the bound D1 ID and assets. This is evidence of missed routing drift in this scenario.
- Destroy removed both resources in 7.0 s. Repeated destroy planned no deletes. For a separate interruption test, sent SIGTERM to the apply process group immediately after Fixture reported created. A new process found zero Workers and one database, planned Fixture noop and Site create, and passed verification in 32.4 s. Final destroy left zero of each. No shared state backend was created.
- Four local spike tests, both Playwright tests, typecheck and lint passed. Independent runners without shared disk, CI service authentication, close-event teardown and billing remain unverified. Resource counts were within published Free allowances. No paid features were enabled.
