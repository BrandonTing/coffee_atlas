# Brew Lab product brief

Agreed product direction for [the roadmap](https://github.com/BrandonTing/coffee_atlas/issues/1). Existing provider, test, language and visual decisions still apply. See the [glossary](../GLOSSARY.md) and [conversation history decision](adr/0006-bean-conversation-history.md).

## #3 Discover in Brew Lab

Start with a new coffee, no collection entry required. Deliver the existing four slices in order. Keep the provider and emulator acceptance checks in [#3](https://github.com/BrandonTing/coffee_atlas/issues/3).

1. Enter a description and ask a follow-up in one mobile conversation. Each submitted message gets one response using available context. Respond in Taiwanese Traditional Chinese, preserve original label wording and keep teaching focused on coffee.
2. Show a concise explanation with expandable origin, variety, processing, roast and brewing rationale. Distinguish label claims, user statements, AI inferences and unknowns. Allow corrections. Optional external research should cite its sources separately and never block the initial response.
3. Offer an editable hand-drip recipe immediately when possible. Keep it within reach while chatting, preserve scroll position and explain choices. A focused brewing screen and stopwatch can wait.
4. Accept a package photo alone in the recommendation flow. Respect an explicit request for explanation only. Ask for clarification when missing information prevents useful guidance.

### Personalization and recipe checks

- Start with one version-controlled equipment setup and conventions. Let the brewer explicitly change device-local defaults such as dose and hot or iced preference. Honor current instructions and equipment constraints first. Explore the new bean’s likely character. Use comparable brews when available to calibrate technique and keep learned tastes secondary and correctable. A label establishes what was printed. Whether the brewer will taste it remains a hypothesis.
- For this 1Zpresso, burr closure reads 6. Clockwise is finer. Count coarser displacement as `X圈 + Y數字 + Z小格`. Two intermediate marks give three steps per numbered interval. Test that two steps finer than `2圈 + 5數字 + 0小格` yields `2圈 + 4數字 + 1小格`. Calculate adjustments in code. Keep the model unknown. Verify steps per interval and per revolution on the physical grinder before relying on conversions.
- Show bean details, dose, water, temperature, grind, bloom quantity and duration, variable main pours and expected time to last drip. Each stage carries its own applicable range, agitation and water-level cue. Use cumulative targets and water-level transitions without scheduled main-pour timestamps.
- For iced recipes allow separate hot water and ice edits. Show both ratios. For 10 g coffee, 160 g hot water and 60 g ice, the final pour target is 160 g, hot-water ratio 1:16 and total-input ratio 1:22. Beverage yield remains unknown.
- Typing makes no AI call. Submit all edits together. Preserve deliberately edited constraints, flag invalid inputs and reconsider the remaining recipe. For a change from 15 g to 18 g explain any departure from proportional scaling. Keep edits on failure and allow manual use and retry. Conversational revisions update the same plan.
- Keep the trusted provider boundary, schema checks, local emulator scenarios, mobile editing and failure recovery tests, and separate opt-in live smoke test.

## #4 Resume, reflect and keep favorites

- Automatically retain messages, photos and recipe revisions. List tentative conversations immediately. Every conversation should lead to a confirmed bean independently of favorites. Show a persistent, nonblocking review prompt after identification. Allow correction and explicit confirmation without favoriting a recipe. Reuse confirmed identities unless new evidence conflicts. Exclude pending entries from Atlas.
- Suggest possible existing matches and let the user choose. Never silently merge. Keep separate bags and roast dates for repeat purchases of the same lot. Different lots, harvests or processing may warrant separate conversations.
- Continue into multiple hot or iced attempts without a mandatory start action. Protect each attempt's plan from later edits. An explicit report of following that plan supports copying settings, subject to stated exceptions. Never infer measured outcomes.
- A message boundary alone never establishes a new brew. Use clear context for follow-ups. For “two clicks finer”, identify the baseline or leave the absolute setting unknown. Distinguish reported values from assumptions and clarify only when it affects advice or a draft. Defer automatic grouping of fragments, reconciliation of corrections and detection of new attempts.
- Accept free-text observations including changes while cooling or as ice melts. Omit scores. Describe visible bed features and check possible causes against taste and drawdown. An uneven bed alone need not prompt a change. Compare attempts on request and explain confounders.
- Keep a satisfying recipe, repeat after a confounder such as an accidental long bloom, or adjust one variable with an observation target. Favoriting remains independent. Occasionally invite a prediction without blocking progress.
- 收藏配方 opens an editable draft for the chosen recipe and relevant observations. Confirm explicitly. Previous attempts remain searchable without requiring individual records.

## Subsequent milestones

1. **#5 My Coffee** — Search across and within bean conversations. Start with names, origin, process, text, confirmation status and favorites. Keep pending entries distinguishable from confirmed collection records. Defer separate Journey management.
2. **#7 Atlas** — Explore confirmed origins before advanced analytics. Show country or region at supported precision, reserve farm pins for verified locations and keep unmapped coffees in the list. Open related bean details from the map.
3. **#9 and #22 MCP access** — Share historical queries. Provide authorized read-only access to confirmed records and separately labeled conversation excerpts. Preserve source and speaker, surface uncertainty and distinguish incompatible calibrations. A failed attempt can inform learning even without a favorite.
4. **#6 and advanced Journeys** — Revisit dedicated comparison and goal management if conversational comparison and search prove insufficient.
