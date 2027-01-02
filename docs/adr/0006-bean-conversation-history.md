# Retain bean conversations separately from confirmed records

Brewers revisit earlier attempts without reviewing a record for every cup. Automatically retain each bean conversation, including extracted evidence, recipe revisions and follow-up discussion, so it can be resumed even before the bean is identified. Choosing 收藏配方 opens a draft for review and explicit confirmation.

Packaging and brewing photos are transient inputs. Brewers can correct readings during review. Retaining the extracted evidence and its provenance avoids operating a separate image store, at the cost of losing access to the original image after reload. A failed analysis requires reattaching the photo after leaving the page.

## Consequences

A conversation entry can appear immediately with a tentative identity. Resuming it, comparing attempts in conversation or suggesting a recipe never confirms a bean, an actual brew or an AI hypothesis. A later recipe revision leaves the plan associated with an earlier attempt intact.

Conversation history can support an explanation of what the user reported. Confirmed structured records remain authoritative for saved facts. [ADR 0007](0007-d1-persistence.md) subsequently selected D1 for storage. Access controls remain a separate decision.

## Conversation turns in the first release

One submitted message starts one turn. The assistant responds using the available conversation context. A turn boundary alone says nothing about whether the brewer made another cup. A cooling note or correction can follow an earlier report.

Automatically reconstructing attempts from fragments risks attaching observations to the wrong recipe. Preserve the messages, leave uncertain details unknown and clarify only when ambiguity affects advice or a draft. Defer automatic grouping, reconciliation of late corrections and detection of new attempts until real examples justify the complexity.
