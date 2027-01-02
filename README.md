# Coffee Atlas

**Turn every cup into an experiment, and every experiment into knowledge.**

Coffee Atlas is an AI-native, mobile-first coffee learning and brewing journal. Start with a bean label photo or description, explore its origin and processing, discuss a suggested recipe, reflect on an actual brew, and confirm an editable structured record before saving.

## Project status

The [Issue #2 foundation](https://github.com/BrandonTing/coffee_atlas/issues/2) provides the mobile home and Brew Journey placeholder. Discover accepts a bean description and follow-up questions, with a separate manual ratio calculator.

- [Roadmap and product principles — Issue #1](https://github.com/BrandonTing/coffee_atlas/issues/1)
- [Discover a coffee bean — Issue #3](https://github.com/BrandonTing/coffee_atlas/issues/3)
- [Brew, reflect and confirm a record — Issue #4](https://github.com/BrandonTing/coffee_atlas/issues/4)

Developer and agent collaboration conventions are in [AGENTS.md](AGENTS.md). This repository uses feature-first tickets and AI-assisted, learning-driven implementation.

## Local development

Use [pnpm](https://pnpm.io/installation) 12.29.0 with Node 24.11+ within the 24.x line, or Node 26 or later. pnpm enforces the Node range in `package.json` during installation. SvelteKit 3.1.1 and Effect 4.1.2 follow [ADR 0001](docs/adr/0001-application-architecture.md). [ADR 0004](docs/adr/0004-alchemy-deployment.md) covers Alchemy and Cloudflare Workers. The pnpm lockfile pins the dependency tree, including the project-local Vite+ CLI. pnpm scripts use that CLI without requiring a global install.

```sh
pnpm install --frozen-lockfile
pnpm run dev
```

Open http://localhost:5173. The UI and automated tests work without credentials. See AI Provider below for live replies.

## Checks and Workers preview

```sh
pnpm run check
pnpm run lint
pnpm exec playwright install chromium
pnpm test
pnpm run check:worker
```

Run `pnpm build` to generate the Alchemy SvelteKit Worker. `pnpm run preview` builds and serves it locally through Miniflare at http://127.0.0.1:8787. `pnpm run check:worker` renders the home page in workerd. The test suite checks the Access policy guard, stylesheet delivery and mobile navigation. On Linux, use `pnpm exec playwright install --with-deps chromium` if browser libraries are missing.

## Manual release

Use a trusted, reviewed checkout and one maintainer machine. No deployment runs on merge. The stack in [alchemy.run.ts](alchemy.run.ts) targets the production Worker `coffee-atlas` with static assets. It expects an existing account-wide Access application covering all Workers with a single allow rule for the owner. Keep version URLs disabled. The guard intentionally stops if it sees additional applications or policies. Review the protection model before sharing the account.

1. Check available Workers Free quotas. Use a token scoped to this account with Workers Scripts Edit and Access Apps and Policies Read. Store `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `ATLAS_ACCESS_EMAIL`, `OPENAI_API_KEY` and `OPENAI_MODEL` in a private file outside the checkout. Set `ATLAS_ENV` to its absolute path. Keep credentials out of build output, Git and CI logs.
2. Run the local checks above. Record the current active Worker version and commit, if any. Run `pnpm run deploy:plan --env-file "$ATLAS_ENV"` and inspect the plan. Expect only Site. Stop on an unexpected replacement, deletion, account, auth profile or resource. Confirm that Alchemy uses environment credentials.
3. To release, run `pnpm run deploy --env-file "$ATLAS_ENV"`. Confirm the plan interactively. Check that anonymous requests to the root and stylesheet redirect to Cloudflare Access, then sign in on a phone and verify the styled home page and navigation. Check the active version and traffic allocation in Workers & Pages.
4. For rollback, select the previous known-good version under Deployments and roll back. Repeat the checks. A rollback changes traffic independently of local state. Reconcile with a reviewed commit and verify the active version again before the next release.

Keep an encrypted backup of `.alchemy/state` after each release. Serialize releases on the same checkout. If interrupted, inspect the plan and Cloudflare inventory before retrying. If state is missing, restore the matching backup first. Avoid blind adoption or deletion. Shared state and automated private PR previews remain in [#16](https://github.com/BrandonTing/coffee_atlas/issues/16).

## Brew Lab history

Open `/discover` to start a conversation or resume a recent one. This database is shared by everyone with access to the private Worker. Keep the existing Access gate in place. Development and preview use separate Miniflare stores under `.wrangler/`, and tests use disposable databases.

After editing [the schema](src/lib/server/tables.ts), run `pnpm exec drizzle-kit generate --name <change>` and review and commit the SQL and metadata in `drizzle/`. Alchemy applies the staged SQL locally and in the production stack. See [ADR 0007](docs/adr/0007-d1-persistence.md).

## AI Provider

Discover sends each submission to a [SvelteKit remote form](src/routes/discover/discover.remote.ts). The experimental `remoteFunctions` flag is enabled in [Vite config](vite.config.ts). Effect Schema validates the submitted fields through Standard Schema before the provider runs. Brew Lab saves the submission in D1 before inference. The server selects up to 12 earlier exchanges from saved history, including the initial description, evidence for current claims and recent discussion. Failed turns wait for manual retry. Photos stay transient and require reattachment after reload. The [OpenAI adapter](src/lib/server/openai.ts) returns a validated hypothesis or a typed failure. The manual calculator stays available if the provider fails.

For live requests, the Alchemy stack binds `OPENAI_API_KEY` as a Worker secret and `OPENAI_MODEL` as a runtime variable. Local Vite development reads the same two private variables from an ignored `.env.local`. For live development use `OPENAI_MODEL=gpt-6.1-terra` in `.env.local`. For production set `OPENAI_MODEL=gpt-6.2-sol` in the private release environment file. Both [Terra](https://developers.openai.com/api/docs/models/gpt-6.1-terra) and [Sol](https://developers.openai.com/api/docs/models/gpt-6.2-sol) support Structured Outputs. Submitting with live credentials can incur charges. Leave these variables unset for offline work.

- `pnpm run test:unit` exercises the Effect service in memory.
- `pnpm run test:integration` starts a fresh [Emulate](https://github.com/vercel-labs/emulate) instance for the adapter. It checks contextual follow-up, malformed output, HTTP 429, credentials, timeout and endpoint isolation.
- `pnpm test` also runs mobile Playwright against the Alchemy build on Miniflare with its own fresh emulator. Both suites use a dummy key and a fixed loopback Responses endpoint with redirects disabled. Scripted replies verify application behavior. Live coaching quality remains unverified.
