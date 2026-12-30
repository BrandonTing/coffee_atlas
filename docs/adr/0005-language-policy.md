# ADR 0005 — Develop in English and guide users in Traditional Chinese (Taiwan)

Proposed in [#20](https://github.com/BrandonTing/coffee_atlas/issues/20).

Use English for code identifiers, comments, technical documentation, issues and pull requests. This keeps the vocabulary in the code consistent with the [domain glossary](../../GLOSSARY.md).

Use Traditional Chinese as written in Taiwan (`zh-TW`) for future UI copy and AI responses, including recipe explanations and discussion of tasting feedback. Use natural Taiwanese coffee terminology even when the user writes in English. Keeping the same terms across the conversation and the editable recipe helps users find the setting the AI suggests changing.

Preserve original names, text from coffee packaging and quoted tasting notes so users can check the guidance against their sources.

For example, a proposed recipe field named `waterTemperature` would appear as 「水溫」. If the user writes “too bitter”, the AI could reply 「你提到『too bitter』。下次可以試著把水溫降低 1°C，看看苦味有沒有減輕。」
