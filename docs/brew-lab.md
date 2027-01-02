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

Use Brew Lab as the workspace name and Discover as the entry action. Preserve existing links. Offer a new conversation and a recent list showing pending and confirmed identities. Reuse this conversation list in My Coffee when #5 adds collection browsing, search and filtering.

- Save each valid submission (text and a photo marker where applicable) before requesting AI guidance. If the AI request fails, keep the turn and wait for the brewer to request a retry. Reuse that turn without duplicating the submission.
- Keep packaging and brewing images only for processing and manual retry on the current page. Release them after success. After reload, ask for re-upload on a failed photo turn. Retain messages, extracted readings, provenance and recipe revisions.
- List tentative conversations immediately. Every conversation should lead to a confirmed bean independently of favorites. Show a persistent, nonblocking review prompt after identification. Allow correction and explicit confirmation without favoriting a recipe. Reuse confirmed identities unless new evidence conflicts. Exclude pending entries from Atlas.
- Expose a read-only, server-side `findBeanCandidates` tool to AI. Validate inputs and results. Defer external MCP access to #22. Retrieve a short list of possible matches using deterministic rules. Give AI only these candidates to compare with the description or photo. Explain matches and conflicts without confidence scores. Ask for useful details in chat and reconsider candidates as evidence arrives without blocking brewing. Let the brewer choose and never silently merge.
- Different roasters mean distinct beans even for the same green lot. For a repeat purchase of the same lot, recommend resuming the existing conversation even months later. Allow a separate conversation linked to the same bean. Keep separate bags and roast dates. Harvest year is optional. Never infer it from purchase dates. Suggest separate beans when known harvests conflict. Missing years alone do not rule out a match. Consider differences in lot and processing.
- Continue into multiple hot or iced attempts without a mandatory start action. Protect each attempt's plan from later edits. An explicit report of following that plan supports copying settings, subject to stated exceptions. Never infer measured outcomes.
- A message boundary alone never establishes a new brew. Use clear context for follow-ups. For “two clicks finer”, identify the baseline or leave the absolute setting unknown. Distinguish reported values from assumptions and clarify only when it affects advice or a draft. Use unambiguous corrections in advice and drafts while preserving both messages. Defer automatic grouping, reconciliation across attempts and detection of new attempts. Only explicit review and confirmation create a structured brew record.
- Accept free-text observations including changes while cooling or as ice melts. Omit scores. Describe visible bed features and check possible causes against taste and drawdown. An uneven bed alone need not prompt a change. Compare attempts on request and explain confounders.
- Keep a satisfying recipe, repeat after a confounder such as an accidental long bloom, or adjust one variable with an observation target. Explain the recommendation in chat without a required workflow action. Favoriting remains independent. Occasionally invite a prediction without blocking progress.
- Allow reflection on a brew made without a prior recipe. Leave its plan unknown. Keep each completed recipe revision selectable from history, excluding intermediate keystrokes. Offer 以此配方討論 alongside 收藏配方. Referencing a recipe gives the conversation context without implying it was brewed.

### History and coaching

- Group the chronological conversation by recipe revision. Collapse older sections, expand the latest and preserve discussion without a recipe. A section can cover several brews or none.
- When a revision is superseded, summarize the previous section in the same AI response where practical. Link the summary to its source messages. Label it as a replaceable AI interpretation and preserve the original messages and confirmed facts.
- Limit AI context to relevant confirmed facts, calibration, selected plans, summaries, recent turns and referenced history. Allow a read-only tool to retrieve supporting excerpts within the current conversation.
- Render validated data through application-owned components for matches, bean confirmation, recipe revisions, adjustments, comparisons and favorite review. Show the proposed change and reasoning. Create a revision only when the brewer applies it or explicitly asks for a change in chat.

### Favorite review

- 收藏配方 opens an editable draft for a selected recipe revision or a reported brew, including relevant observations. A manually reported brew needs no prior recipe. Suggest an editable name grounded in available evidence. Allow incomplete drafts. Highlight missing fields immediately. On invalid confirmation show an alert, focus the first error and preserve edits. Confirm explicitly. An unbrewed recipe can be favorited without creating a brew or feedback. Previous attempts remain available in conversation history without individual records. Full search belongs to #5.
- Require a bean name or alias, favorite name, hot or iced method, dose, hot water, temperature, grind setting and ice quantity for iced coffee. Bean confirmation, detailed pours, measured duration and tasting notes are optional. A pending bean stays off Atlas.
- Default the reusable recipe to reported settings. Clearly mark any missing settings borrowed from the selected plan. Never copy those defaults into actuals. Editing the favorite leaves the plan and actuals intact.
- Allow another reviewed brew to link to an existing favorite without duplicating it. Offer a separate favorite for a changed recipe. Defer corrections to confirmed records to #5.

### Recovery and privacy

- Keep conversations, extracted evidence, recipe revisions and confirmed records available across the private owner's devices. Keep brewing preferences device-local.
- Keep unconfirmed favorite edits out of server storage. After interruption the brewer can regenerate the draft from retained history. Restoring unsaved edits locally is optional. Canceling leaves the conversation intact.
- If an edit is stale, preserve the unsaved input and offer to load the latest version. Keep review edits after a failed confirmation. Retrying a successful confirmation must return the original result.
- Explain what survives before confirming deletion. Remove conversation messages, summaries and unreferenced revisions. Preserve confirmed records, favorites and their supporting snapshots and provenance.
- Prioritize $0 infrastructure costs and leave room in shared quotas for other projects. Use [D1 subject to integration verification](adr/0007-d1-persistence.md). Defer image storage. Verify migrations, manual export and provider recovery before production. Defer scheduled backups and require approval for paid infrastructure.

## Subsequent milestones

1. **#5 My Coffee** — Search across and within bean conversations. Start with names, origin, process, text, confirmation status and favorites. Keep pending entries distinguishable from confirmed collection records. Defer separate Journey management.
2. **#7 Atlas** — Explore confirmed origins before advanced analytics. Show country or region at supported precision, reserve farm pins for verified locations and keep unmapped coffees in the list. Open related bean details from the map.
3. **#9 and #22 MCP access** — Share historical queries. Provide authorized read-only access to confirmed records and separately labeled conversation excerpts. Preserve source and speaker, surface uncertainty and distinguish incompatible calibrations. A failed attempt can inform learning even without a favorite.
4. **#6 and advanced Journeys** — Revisit dedicated comparison and goal management if conversational comparison and search prove insufficient.
