# Coffee Atlas

**Turn every cup into an experiment, and every experiment into knowledge.**

Coffee Atlas is an AI-native, mobile-first coffee learning and brewing journal. Start with a bean label photo or description, explore its origin and processing, discuss a suggested recipe, reflect on an actual brew, and confirm an editable structured record before saving.

## Project status

The [Issue #2 foundation](https://github.com/BrandonTing/coffee_atlas/issues/2) provides the mobile home and placeholder routes for Discovery and Brew Journeys. The AI Provider is deferred to the next slice.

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

Open http://localhost:5173. This slice needs no environment variables or credentials.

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

1. Check available Workers Free quotas. Use a token scoped to this account with Workers Scripts Edit and Access Apps and Policies Read. Store `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` and `ATLAS_ACCESS_EMAIL` in a private file outside the checkout. Set `ATLAS_ENV` to its absolute path. Keep credentials out of build output, Git and CI logs.
2. Run the local checks above. Record the current active Worker version and commit, if any. Run `pnpm run deploy:plan --env-file "$ATLAS_ENV"` and inspect the plan. Expect only Site. Stop on an unexpected replacement, deletion, account, auth profile or resource. Confirm that Alchemy uses environment credentials.
3. To release, run `pnpm run deploy --env-file "$ATLAS_ENV"`. Confirm the plan interactively. Check that anonymous requests to the root and stylesheet redirect to Cloudflare Access, then sign in on a phone and verify the styled home page and navigation. Check the active version and traffic allocation in Workers & Pages.
4. For rollback, select the previous known-good version under Deployments and roll back. Repeat the checks. A rollback changes traffic independently of local state. Reconcile with a reviewed commit and verify the active version again before the next release.

Keep an encrypted backup of `.alchemy/state` after each release. Serialize releases on the same checkout. If interrupted, inspect the plan and Cloudflare inventory before retrying. If state is missing, restore the matching backup first. Avoid blind adoption or deletion. Shared state and automated private PR previews remain in [#16](https://github.com/BrandonTing/coffee_atlas/issues/16).
