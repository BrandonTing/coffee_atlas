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

Use [pnpm](https://pnpm.io/installation) 12.26.0 with Node 24.11+ within the 24.x line, or Node 26 or later. pnpm enforces the Node range in `package.json` during installation. SvelteKit 3.1.1, Effect 4.1.2, and the Cloudflare adapter 8.0.2 follow [ADR 0001](docs/adr/0001-application-architecture.md). The pnpm lockfile pins the dependency tree, including the project-local Vite+ CLI. pnpm scripts use that CLI without requiring a global install.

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
