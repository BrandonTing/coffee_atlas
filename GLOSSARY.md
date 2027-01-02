# Coffee Atlas

Established domain language from [roadmap #1](https://github.com/BrandonTing/coffee_atlas/issues/1) and issues [#3](https://github.com/BrandonTing/coffee_atlas/issues/3) and [#4](https://github.com/BrandonTing/coffee_atlas/issues/4).

## Language

**Brew Lab**:
The workspace where the user explores a **Bean**, revises a **Proposed Recipe** and reflects on actual brews.

**Bean Conversation**:
The ongoing discussion of one **Bean** in **Brew Lab**, including extracted evidence, recipe revisions and tasting notes. It can be resumed before the bean is confirmed and can span multiple hot and iced **Brew Sessions**.

**Bean**:
A coffee identity described by available evidence such as producer, harvest, lot, processing and roaster. Different roasters define distinct **Beans** even for the same green lot, while a new roast date alone does not change identity.

**Bag**:
A particular package of a **Bean** with its own roast date and purchase details when known. Several **Bags** can share a **Bean Conversation**, and one **Bean** can have several conversations.

**Bean Confirmation**:
The user's explicit review and acceptance of a **Bean** identity and supported details for the **Collection**. Unknown details stay unknown and a **Favorite Recipe** is optional.

**Discovery**:
The part of a conversation where the user explores a **Bean** from a description or packaging photo and can develop a **Proposed Recipe**. The same conversation can continue through brewing and tasting.

**Brewing Profile**:
A user's saved, editable equipment, **Grinder Calibration**, brewing preferences and pouring conventions.

**Grinder Calibration**:
The relationship between a particular grinder's physical zero, dial markings and direction of adjustment. The dial can show a number other than zero when the burrs are closed.

**Grind Setting**:
A grinder position relative to its **Grinder Calibration**. For a multi-turn dial measured from burr closure, `X圈 + Y數字 + Z小格` counts full turns, additional numbered intervals and additional small steps toward coarser grounds.

**Pour Stage**:
One pour in a **Proposed Recipe**, with its own **Pour Target**, **Pouring Range**, agitation instructions and, where applicable, **Water Level** cue to begin. The number of pours can vary by recipe.

**Pour Target**:
The cumulative weight of water poured through the dripper, including bloom water and excluding ice in the server. Moving from 30 g to a 120 g target adds 90 g.

**Pouring Range**:
How far a circular pour reaches from the center of the coffee bed. The reference points are 50% (small central circles), 70% (middle), 80% (near the outer edge, clear of the paper) and 95% (near the paper).

**Water Level**:
The visual cue for starting the next pour. Level A means the bed is almost exposed, B means about a quarter of the water height remains, C means about half remains and D means keeping the water high.

**Bloom Duration**:
The planned time for the initial wetting phase before the main pours begin.

**Expected Brew Time**:
The estimated range of elapsed time from the first pour to the last drip. It helps interpret flow while **Water Level** guides the start of subsequent main pours.

**Proposed Recipe**:
The current editable brewing plan, including parameters, reasoning and uncertainty. Direct edits and conversational revisions change the plan without establishing what actually happened in a **Brew Session**.

**Recipe Snapshot**:
The version of the **Proposed Recipe** associated with a particular **Brew Session**. Later recommendations leave that plan unchanged.

**Brew Session**:
An actual brewing event, with or without a prior **Proposed Recipe** or saved record. An explicit report of following a **Recipe Snapshot** establishes the settings followed, while unreported outcomes such as elapsed time remain unknown.

**Tasting Feedback**:
The user's own description of an actual brew's aroma, taste and mouthfeel, including any changes as the drink cools or ice melts.

**AI Hypothesis**:
An AI-proposed explanation or possible adjustment, distinct from a user observation or established fact.

**Provenance**:
The attribution of information to sources such as label extraction, user input, an external reference or AI inference, including an explicit unknown where applicable.

**Favorite Recipe**:
A recipe the user has reviewed and chosen to revisit, even before brewing it. It can be linked to multiple **Brew Sessions**, including unsuccessful attempts worth learning from.

**Structured Draft**:
An editable extraction prepared for review when the user chooses to keep a **Favorite Recipe**. It becomes a **Confirmed Structured Record** only after explicit confirmation.

**Confirmed Structured Record**:
Structured information explicitly reviewed and confirmed by the user for persistence. Confirmed structured records are the source of truth for saved facts and comparisons.

**Collection**:
All confirmed beans, independent of Brew Journey activity.

**Brew Journey**:
An experiment that can be explicitly active or historical. Its identity is distinct from Bean identity; a bean may support multiple experiment goals.
