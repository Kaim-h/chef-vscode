# Language reference

## Authority and access

The authoritative reference is David Morgan-Mar's [Chef specification](https://www.dangermouse.net/esoteric/chef.html), including the July 2003 syntax additions and spelling correction. On 2026-11-30 direct retrieval returned HTTP 403, but indexed text from the original URL and its non-www variant was available for review. This is a reference review, not a native interpreter conformance test.

## Initial implementation requirements

- Preserve sentence-oriented methods independently of physical line boundaries.
- Preserve multiword ingredient names and optional free-form introductory prose.
- Recognize the prescribed recipe section order and blank-line boundaries.
- Treat ingredient values and measures as separate syntactic elements; do not assume every ingredient has an initial value.
- Recognize numerical ordinal utensil identifiers, rather than spelled-out ordinals.
- Prefer the corrected spelling of Liquefy in new completions; recognize deprecated Liquify.
- Resolve loop pairing independently of the arbitrary verb used to introduce the closing instruction.
- Keep auxiliary recipe resolution separate from execution semantics.

## Scaffold review

The initial recipe template and Sweetened Butter example follow the documented section structure and use the documented push, addition, transfer and serving operations. The other snippets cover clearing a bowl and invoking an auxiliary recipe. The expected numeric result of Sweetened Butter is 125 by inspection; actual interpreter output has not been tested.

The formal instruction templates do not consistently include definite articles before utensil names, although published Chef examples use them. Retain natural articles in the initial snippets and document this discrepancy; do not turn the templates into restrictive validation rules without further examination of the author's examples.

## Next milestone

The TextMate grammar should highlight recipe structure and method vocabulary without pretending to validate complete programs. Include original fixtures for continuous prose, wrapped sentences, multiword names, optional metadata, multiple recipes, and incomplete editor input. The subsequent parser should distinguish syntax, semantic errors and interpreter-specific behavior.

No third-party grammar or interpreter implementation has been incorporated. Future compatibility profiles are deferred.
