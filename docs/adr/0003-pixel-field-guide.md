# ADR 0003: Pixel field-guide visual direction

## Context

We tried a single mobile Discover view with pixel-art terrain and an editable recipe. The maintainer approved the direction. It makes exploring a bean’s origin feel like reading a field guide while keeping recipe editing easy to scan and use on a phone. [Discover #3 design discussion](https://github.com/BrandonTing/coffee_atlas/issues/3#issuecomment-7666836750)

## Decision

- Use original pixel illustrations, parchment panels, and restrained monospace labels to establish the field-guide style. Use readable body text, native numeric controls, and visible focus indicators for brewing tasks.
- Use pixel terrain as illustration. On the future origin map, highlight a region when that is the finest resolution the evidence supports. Place a precise marker only when the location is verified.
- Apply the direction first to the [Discover sample view](../../src/routes/discover/+page.svelte). Extend it as other views are built and reviewed on mobile.
