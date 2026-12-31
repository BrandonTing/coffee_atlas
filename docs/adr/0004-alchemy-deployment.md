# ADR 0004 — Deploy Coffee Atlas with Alchemy v2

Accepted 2026-12-26 by the maintainer after [#15](https://github.com/BrandonTing/coffee_atlas/issues/15). Amends [ADR 0001](0001-application-architecture.md).

## Decision

Use Alchemy v2 to declare the SvelteKit Worker and Static Assets. Keep the compatibility date and flags in [one site definition](../../deployment/site.mjs). Alchemy supplies the adapter. Miniflare runs the generated Worker for credential-free HTTP and mobile tests. Keep Vite+ for development.

Start with manual releases and local state under a single maintainer. Verify Cloudflare Access before applying the stack. Disable version URLs. The account-wide Access rule remains independently managed. The production stack has no D1 fixture or test route. Discover #3 adds the OPENAI_API_KEY secret and OPENAI_MODEL runtime variable. Emulate remains local to tests.

## Evidence and alternatives

The [Alchemy experiment](https://github.com/BrandonTing/coffee_atlas/blob/ed88ee2399b66444bb3c33251d0ca543be1b0a61/docs/research/alchemy-spike.md) and [cf experiment](https://github.com/BrandonTing/coffee_atlas/blob/fd26ce1e0814f8d18fc68466adfb205e654334ae/docs/research/cf-spike.md) both passed private mobile access, updates, rollback with a persistent marker and repeatable cleanup. Alchemy recovered from a process interruption after D1 creation using its saved plan state. The cf trial used a deliberate checkpoint and custom ownership checks.

Alchemy gives us resource planning, ordering and cleanup in the Effect ecosystem. We accept responsibility for protecting and recovering state. cf 1.2.0 rejected direct SvelteKit migration and needed a separate package with Wrangler bundling. Wrangler alone worked for local packaging but left lifecycle orchestration to us. Reconsider cf when its SvelteKit integration works directly or if managing Alchemy state outweighs the automation benefit.

## Consequences

- Pin Alchemy and its integrations to 2.0.0-beta.85 for Effect 4.1.2. The transitive sql-d1 override aligns peer versions. Recheck it during upgrades. It does not select application storage.
- A normal Alchemy plan reported no change after an external traffic rollback in the spike. Verify the active deployment independently. Follow the [release and recovery steps](../../README.md#manual-release).
- The $0 monthly infrastructure target remains unverified across billing cycles. Before enabling CI releases, resolve shared state, concurrent updates, Access service identity and cancellation cleanup under [#16](https://github.com/BrandonTing/coffee_atlas/issues/16).
