# Language reference

## Authority and access

The authoritative reference is David Morgan-Mar's [Chef specification](https://www.dangermouse.net/esoteric/chef.html), including the July 2003 syntax additions and spelling correction. On 2026-11-30 direct retrieval returned HTTP 403, but indexed text from the original URL and its non-www variant was available for review. The maintainer subsequently supplied a complete Markdown copy of the main specification page (last updated 14 March 2022), which was reviewed on the same date. The linked sample recipes are separate pages and were not included in that copy. The copyrighted source is referenced rather than reproduced here. This is a reference review, not a native interpreter conformance test.

## Initial implementation requirements

- Preserve sentence-oriented methods independently of physical line boundaries.
- Preserve multiword ingredient names and optional free-form introductory prose.
- Recognize the prescribed recipe section order and blank-line boundaries.
- The ingredient section itself is optional. Initial values are optional; reading an undefined value is a runtime error, not a declaration syntax error. Repeated declarations replace previous values.
- Distinguish dry, liquid and ambiguous measures; heaped and level designate dry measures. Preserve unspecified measures and names.
- Recognize numerical ordinal utensil identifiers, rather than spelled-out ordinals.
- Prefer the corrected spelling of Liquefy in new completions; recognize deprecated Liquify.
- Resolve loop pairing independently of the arbitrary verb used to introduce the closing instruction.
- Loop conditions and optional decrement targets can refer to different ingredients; loops can nest and Set aside exits the innermost loop.
- Auxiliary calls copy all caller bowls and dishes; on return, the first auxiliary bowl is transferred into the caller's first bowl in order. Keep symbol resolution separate from execution semantics.
- Keep cooking time and oven temperature metadata separate from method instructions.

## Scaffold review

The initial recipe template and Sweetened Butter example follow the documented section structure and use the documented push, addition, transfer and serving operations. The other snippets cover clearing a bowl and invoking an auxiliary recipe. The expected numeric result of Sweetened Butter is 125 by inspection; actual interpreter output has not been tested.

The formal instruction templates do not consistently include definite articles before utensil names, although published Chef examples use them. Retain natural articles in the initial snippets and document this discrepancy; do not turn the templates into restrictive validation rules without further examination of the author's examples.

## Open interpretation questions

- The Serves section describes it as necessary for output, but Refrigerate with an explicit duration also outputs dishes. Do not require Serves for every output-producing recipe.
- The source specifies conjugated loop endings without defining a complete conjugation algorithm. Avoid a fixed verb vocabulary or unsupported rejection of irregular forms.
- The source says an unnumbered utensil is used when only one of that kind exists; behavior of mixed numbered and unnumbered references requires clarification.
- Numeric lexical forms, case sensitivity and the precise boundary of a reasonable ingredient name are not fully specified. Record implementation decisions separately from source requirements.

## Next milestone

The TextMate grammar should highlight recipe structure and method vocabulary without pretending to validate complete programs. Include original fixtures for continuous prose, wrapped sentences, multiword names, optional metadata, multiple recipes, and incomplete editor input. The subsequent parser should distinguish syntax, semantic errors and interpreter-specific behavior.

No third-party grammar or interpreter implementation has been incorporated. Future compatibility profiles are deferred.
