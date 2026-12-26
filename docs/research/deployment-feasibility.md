# Deployment feasibility for [#15](https://github.com/BrandonTing/coffee_atlas/issues/15)

**Scope.** Run disposable deployments with cf and Alchemy v2. Keep Wrangler 4.171.0 as the [local control](workers-infrastructure-testing.md). At `7e6b963`, [the scripts](https://github.com/BrandonTing/coffee_atlas/blob/4ae12375d49ceca8ce4fc1ffa20881320ab99b67/package.json) already build and package the [Worker](https://github.com/BrandonTing/coffee_atlas/blob/4ae12375d49ceca8ce4fc1ffa20881320ab99b67/wrangler.jsonc). This review covers source and documentation only. All experiments below remain unverified.

## Private smoke tests on Free

A disposable Worker's stable `<name>.<account>.workers.dev` hostname serves its production deployment even when we call it a preview. [Worker-level Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/) can cover production and previews together. Preview-only protection leaves that stable URL open. [Version URLs](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/) and aliases can expose other builds. With no prior setting they follow `workers_dev`, and omission can preserve an existing setting.

- Start with both `workers_dev: false` and `preview_urls: false` and no other routes. Verify that Access can be attached before enabling the stable hostname. If that fails, require pre-existing account-wide protection or stop. Check for Worker-level bypass policies. Keep version URLs explicitly disabled on every release.
- Before and after redeploy and rollback, probe SSR and CSS anonymously without following redirects. Reject any exposed content on the stable host, version hosts, aliases or alternate routes. With an allowed identity or [service token](https://developers.cloudflare.com/cloudflare-one/access-controls/service-credentials/service-tokens/), verify the expected HTML, stylesheet and server-only dummy binding. Keep Access until the Worker is gone.
- [Zero Trust Free](https://www.cloudflare.com/plans/zero-trust-services/) targets teams under 50 users. [Access defaults](https://developers.cloudflare.com/cloudflare-one/account-limits/) include 500 applications and 50 domains per application. [Workers Free](https://developers.cloudflare.com/workers/platform/limits/) allows 100 Workers per account and 100,000 Worker requests daily. Check remaining capacity before provisioning.

## Build compatibility

[The Vite config](https://github.com/BrandonTing/coffee_atlas/blob/4ae12375d49ceca8ce4fc1ffa20881320ab99b67/vite.config.ts) configures Kit 3.1.1 with adapter-cloudflare 8.0.2 and StyleX under Vite+ 1.9.0, with Vite aliased to Vite+ core 8.4.0.

- **cf** can [manage account resources alongside Wrangler](https://developers.cloudflare.com/cf/wrangler/). For deployment, inspect [`cf migrate --dry-run`](https://developers.cloudflare.com/cf/wrangler/migrate/) in a disposable copy. Migration adds `cloudflare.config.ts` beside Wrangler config and framework detection can rewrite Vite setup. [Vite+ support](https://developers.cloudflare.com/workers/vite-plugin/vite-plus/) alone does not establish Kit detection or adapter compatibility. Check generated changes, which config the adapter reads, `cf build`, `cf dev` and the existing local preview.
- **Alchemy v2** [injects its own Kit adapter](https://alchemy.run/cloudflare/frontend/sveltekit/) and adds `nodejs_compat`. Remove the explicit adapter in the experiment. Verify Vite alias resolution and StyleX output. Alchemy dev uses Node SSR with proxied bindings, so also exercise the built Worker.

Pin each candidate and compare the same revision against `pnpm run check:worker`. Trace any replacement for `.svelte-kit/cloudflare/_worker.js`, the `ASSETS` directory and binding, compatibility date `2026-08-06` and `nodejs_compat`. Check SSR and generated CSS before accepting a config change.

## Alchemy state and cost

[Remote state](https://alchemy.run/state-store) survives fresh runners. Bootstrap creates a separate Worker, SQLite Durable Object and Secrets Store credentials. With `CI=true`, Alchemy recovers credentials through a temporary edge-preview Worker. Preserve the same account, stack and stage across [CI runs](https://alchemy.run/cloudflare/tutorial/part-5). Keep deployment credentials in trusted runner secrets.

[SQLite Durable Objects qualify for Free](https://developers.cloudflare.com/durable-objects/platform/pricing/) within quotas. [Secrets Store is in open beta](https://developers.cloudflare.com/secrets-store/). Confirm account eligibility, quotas and pricing before bootstrap. A zero-cost end-to-end run remains unproven. Test whether Access blocks either state endpoint, then plan, update and destroy from separate clean runners. Inventory persistent bootstrap resources separately. Avoid adopting a shared Worker or deleting shared state.

## Interrupted cleanup

[GitHub cancellation](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-cancellation) re-evaluates conditions and can kill the process tree. Even an `always()` cleanup step cannot guarantee deletion. Use a stable PR and candidate identifier for the preview. Track run IDs separately so stale cleanup cannot remove a newer revision. Make cleanup repeatable and independently reconcile expired resources with verified ownership. Cancel once after creation and once during teardown. Confirm a fresh runner can remove only the owned Worker, D1 database and dedicated Access application, then repeat safely.
