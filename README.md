# Coffee Atlas

**Turn every cup into an experiment, and every experiment into knowledge.**

Coffee Atlas is an AI-native, mobile-first coffee learning and brewing journal. Start with a bean label photo or description, explore its origin and processing, discuss a suggested recipe, reflect on an actual brew, and confirm an editable structured record before saving.

## Project status

The [Issue #2 foundation](https://github.com/BrandonTing/coffee_atlas/issues/2) provides the mobile home and placeholder routes for Discovery and Brew Journeys. The server-only AI Provider uses a deterministic in-memory response. Discovery still shows a fictional recipe.

- [Roadmap and product principles — Issue #1](https://github.com/BrandonTing/coffee_atlas/issues/1)
- [Discover a coffee bean — Issue #3](https://github.com/BrandonTing/coffee_atlas/issues/3)
- [Brew, reflect and confirm a record — Issue #4](https://github.com/BrandonTing/coffee_atlas/issues/4)

Developer and agent collaboration conventions are in [AGENTS.md](AGENTS.md). This repository uses feature-first tickets and AI-assisted, learning-driven implementation.

## Local development

Use [pnpm](https://pnpm.io/installation) 12.29.0 with Node 24.11+ within the 24.x line, or Node 26 or later. pnpm enforces the Node range in `package.json` during installation. SvelteKit 3.1.1, Effect 4.1.2, and the Cloudflare adapter 8.0.2 follow [ADR 0001](docs/adr/0001-application-architecture.md). The pnpm lockfile pins the dependency tree, including the project-local Vite+ CLI. pnpm scripts use that CLI without requiring a global install.

```sh
pnpm install --frozen-lockfile
pnpm run dev
```

Open http://localhost:5173. This slice needs no environment variables or credentials.

## Checks and Workers preview

```sh
pnpm run check
pnpm run lint
pnpm exec playwright install chromium
pnpm test
pnpm run check:worker
```

Vite+ lints scripts, and `svelte-check` checks Svelte components. The Playwright suite builds the app, starts local Wrangler, and navigates both placeholder routes at a mobile viewport. On Linux, use `pnpm exec playwright install --with-deps chromium` if browser system libraries are missing.

Run `pnpm run preview` to inspect the production build at http://localhost:8787. Wrangler runs the SvelteKit Worker and serves built browser assets from the directory in [wrangler.jsonc](wrangler.jsonc). The `check:worker` script verifies deployment packaging with a dry run.

## AI Provider

Run `pnpm run test:unit` for the offline provider tests. `pnpm test` runs them before Playwright.
The [Effect service](src/lib/server/ai-provider.ts) accepts a description and returns a schema-checked AI hypothesis or a typed failure. The stub always returns the same example regardless of input. It makes no HTTP requests. The live adapter and Discovery integration belong to #3.

[Runtime configuration](src/env.ts) declares two optional private variables for server code via `$app/env/private`. To exercise local Wrangler bindings, put these placeholders in an ignored `.dev.vars` file at the project root before running `pnpm run preview`:

```dotenv
OPENAI_API_KEY=local-placeholder-only
OPENAI_MODEL=example-model
```

Leave both unset for normal foundation work. For a future live Worker, configure `OPENAI_MODEL` as a runtime variable in the Cloudflare dashboard and enter the key at the prompt for `pnpm exec wrangler secret put OPENAI_API_KEY`. This command updates the remote Worker. Keep keys out of source, client data and Wrangler plaintext variables. See [Workers secrets](https://developers.cloudflare.com/workers/configuration/secrets/).

## Reproduce the Emulate experiment

From the repository root on Node 26.15, install the probe dependencies separately. Installation needs registry access. The probe uses a dummy key and restricts SDK requests to the loopback Responses endpoint with redirects disabled.

```sh
probe_dir=$(mktemp -d)
cp scripts/emulate-probe.mjs "$probe_dir/"
(
  cd "$probe_dir" || exit 1
  npm init -y >/dev/null
  npm install --ignore-scripts --no-audit --no-fund emulate@0.15.0 @emulators/ai@0.15.0 ai@7.1.15 @ai-sdk/openai@4.0.141 zod@4.6.7
  node emulate-probe.mjs
)
```

A successful run exits silently with status 0. With retries disabled, two identical requests returned the scripted explanation. A numeric explanation produced `AI_NoObjectGeneratedError`, a rate-limit rule surfaced HTTP 429, and an 800 ms first-byte delay exceeded the 100 ms deadline with `TimeoutError`. All four cases worked with [Emulate](https://github.com/vercel-labs/emulate) rules alone. Unscripted output can satisfy the requested schema, so keep the explicit malformed fixture. The probe checks SDK behavior with a small Zod schema. It does not verify live model behavior, credentials, or the #3 adapter. Keep the Effect tests independent of HTTP.
