# Private preview experiments · [#15](https://github.com/BrandonTing/coffee_atlas/issues/15)

Use [the merged research revision](https://github.com/BrandonTing/coffee_atlas/commit/4ae12375d49ceca8ce4fc1ffa20881320ab99b67) as the shared base. Keep the experimental branches out of production. [The feasibility note](deployment-feasibility.md) describes the hypotheses behind the checks.

## Local control

On Linux with Node 26.15.1 and pnpm 12.29.0, `pnpm install --frozen-lockfile` succeeded. The project used SvelteKit 3.1.1, Vite+ 1.9.0, adapter-cloudflare 8.0.2 and Wrangler 4.171.0.

| Command | Observed on the shared base |
| --- | --- |
| `pnpm check:worker` | Built and packaged the Worker in 16.3 s wall time, 314 KiB upload estimate, 75.07 KiB compressed, ASSETS binding present. Dry run only. |
| `pnpm check` and `pnpm lint` | Passed. Svelte reported zero errors and warnings. |
| `pnpm test` | Both tests passed in 27.4 s including preview startup. Verified the SSR title, served stylesheet, mobile navigation and interactive dose change. |

Chromium initially failed to launch. Supplying the Ubuntu libnspr4, libnss3 and libasound2t64 libraries through the process library path fixed it without changing the project. Timings are single observations with shared machine load. Compare equivalent operations only.

## Remote evidence required before a decision

Wrangler reported no authenticated session. No Cloudflare credentials were present in the environment, and GitHub listed no repository Actions secrets or environments. No account quotas, Access policies or state backends were verified. The repository is public. Keep credentials out of jobs that evaluate untrusted changes.

For each candidate, record the commit, PR, run, resource ownership and timestamps without tokens or binding values. Run these checks sequentially across candidates after checking available Free quotas.

1. Verify Access protection before the first externally reachable request. Check that anonymous requests cannot retrieve HTML or CSS at any stable, version or alias URL. Confirm phone and service identity access separately.
2. Write a different marker through each preview, read it back and verify the other preview cannot see it. Check the dummy binding through a boolean result and scan responses for leakage. Exercise the stub and explicit dummy opt-in.
3. Update the same PR from revision A to B. Verify the stable URL serves B and the marker survives. In a separate manual experiment roll back to A, then read the marker again.
4. Manually interrupt after database creation, retry and inventory duplicates. Change a disposable resource outside the tool and record the observed plan and repair. Keep deliberate faults out of routine CI.
5. Close the PR. Verify the Worker, database and dedicated Access application disappear, repeat cleanup and check other previews still work. Test cancellation recovery from a fresh runner. Account separately for any retained shared state.

Leave the ADR and [production adoption](https://github.com/BrandonTing/coffee_atlas/issues/16) pending until the comparison has been reviewed.

## cf 1.2.0 · local workaround verified

[Candidate 89f880a and reproduction steps](https://github.com/BrandonTing/coffee_atlas/blob/89f880af536a03b01f8ce99275506f7c810807ab/docs/research/cf-spike.md). Independently repeated `pnpm exec cf migrate --dry-run`. It detected SvelteKit and explicitly rejected migration. The candidate keeps adapter-cloudflare, stages a separate Worker package and uses cf with Wrangler bundling. Maintaining that extra packaging step is an ongoing cost.

The initial `pnpm spike:cf` took 19.49 s. A second run passed the packaged manifest checks, HTTP checks, emulated database isolation and continuity across revisions, then removed temporary state. The CLI logs cancellation when the runner intentionally terminates dev servers. Both existing Playwright tests also passed on rerun (9.1 s) against the Wrangler control.

The dummy marker is plaintext fixture data. The local configuration refuses Cloudflare credentials. A remote implementation still needs resource creation, private routing, state recovery and teardown. The inactive workflow template runs only local emulation. The current GitHub OAuth grant lacks workflow scope, so no workflow was installed.

## Alchemy v2 · local plan and runtime verified separately

[Candidate d0457e7 and reproduction steps](https://github.com/BrandonTing/coffee_atlas/blob/d0457e7d8998fd22516743afb7a236df7ea7c04d/docs/research/alchemy-spike.md). The initial three tests took 18.19 s. Independently reran `pnpm run test:alchemy` (3 passed, 20.23 s) and the Wrangler control `pnpm test` (2 passed, 9.6 s).

The stack used temporary filesystem state. Its local plan updated the Worker while preserving D1 and reported two deletes followed by zero on repeated destruction. The runtime test loaded generated modules in workerd with manually supplied bindings. It checked SSR, hashed CSS, dummy configuration and isolated D1 counters. The dev server uses Node SSR. A successful runtime test can still miss a mismatch between the declared stack and deployed bindings.

## Comparison and review

| Question | cf 1.2.0 | Alchemy 2.0.0-beta.85 |
| --- | --- | --- |
| What must we maintain? | Extra Worker project, adapter output mapping and custom Effect process cleanup | Injected adapter, five direct development dependencies and a sql-d1 override for Effect 4.1.2 |
| What survived an update? | Emulated D1 data across sequential dev servers | Local stack state across compilations, plus a separate runtime persistence check |
| What did cleanup prove? | Temporary directory removal on success and a tested SIGTERM path | Local plan deletes resources and a second destroy has no work |
| What remains uncertain? | Ownership and reconciliation across runners | Remote state bootstrap, cost, recovery and provider binding fidelity |

The two suites exercise different operations. Their durations do not establish a speed advantage. Alchemy provided stronger local evidence for resource planning. Its dependency constraints and shared state costs need investigation before adoption. For cf, record expected counters directly in the scenario table before extending the suite, since the current test derives the expected count from a revision label.

**Status: partial.** Both branches deliberately reject live execution. Credentials alone cannot enable them. Neither has working PR-close teardown, Access provisioning, live rollback or drift repair. Both workflow templates are inactive. Test the privacy boundary and reconcile the actual deployed bindings before evaluating remote recovery. Keep #15 open.
