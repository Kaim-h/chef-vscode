# Language reference

This document records the initial review of the original specification, not an exhaustive reference for the released implementation. For current executable behavior and documented differences, see [execution design](execution-design.md) and [interpreter compatibility](interpreter-compatibility.md). The historical review below is retained; optional natural-language extensions are a separate future roadmap item ([#21](https://github.com/thebentnib/chef-vscode/issues/21)), not current syntax.

## Authority and access

The authoritative reference is David Morgan-Mar's [Chef specification](https://www.dangermouse.net/esoteric/chef.html), including the July 2003 syntax additions and spelling correction. On 2026-11-30 direct retrieval returned HTTP 403, but indexed text from the original URL and its non-www variant was available for review. The maintainer subsequently supplied a complete Markdown copy of the main specification page (last updated 14 March 2022), which was reviewed on the same date. The maintainer subsequently supplied the text of both linked author examples, Hello World Souffle and Fibonacci Numbers with Caramel Sauce, for comparison. The copyrighted source is referenced rather than reproduced here. This is a reference review, not a native interpreter conformance test.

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

## Author examples

References: [Hello World Souffle](https://www.dangermouse.net/esoteric/chef_hello.html) and [Fibonacci Numbers with Caramel Sauce](https://www.dangermouse.net/esoteric/chef_fib.html), supplied by the maintainer.

- Both examples use continuous method prose. The first uses multiword names, ingredients without measures, several measure types and conversion of bowl contents to liquid output.
- The examples demonstrate both presence and absence of definite articles before utensils; the Fibonacci example also demonstrates an article before a Fold ingredient and loop operands with and without an article. Accept the demonstrated forms rather than requiring one uniform article convention.
- The Fibonacci example uses arithmetic instructions without an explicit destination and a Stir instruction without an explicit bowl. Preserve these abbreviated forms.
- The Fibonacci example invokes an auxiliary recipe using different capitalization from its title. Resolve this demonstrated difference in recipe-name lookup; broader case rules remain open.
- Its loop pairs use different opening and closing verbs, with conjugated opening verbs after the termination marker. Support regular conjugations, including verbs ending in e; do not restrict loop verbs to a culinary keyword list.
- Its auxiliary recipe recursively calls itself, omits introductory comments and Serves, and uses immediate termination without an output duration. Recursion is not inherently a semantic error.

These observations are source-level evidence, not execution results. Use original regression fixtures inspired by the demonstrated structures rather than redistributing the author examples.

## Open interpretation questions

- The Serves section describes it as necessary for output, but Refrigerate with an explicit duration also outputs dishes. Do not require Serves for every output-producing recipe.
- The source specifies conjugated loop endings without defining a complete conjugation algorithm. Avoid a fixed verb vocabulary or unsupported rejection of irregular forms.
- The source says an unnumbered utensil is used when only one of that kind exists; behavior of mixed numbered and unnumbered references requires clarification.
- Numeric lexical forms, broader case sensitivity beyond the demonstrated recipe-name lookup and the precise boundary of a reasonable ingredient name are not fully specified. Record implementation decisions separately from source requirements.

- Built-in instruction words are not explicitly excluded from the general loop syntax. For example, Stir the cream. fits the loop opening form but neither documented Stir operation. Some forms (notably abbreviated arithmetic and liquid conversion) may overlap. The specification supplies no explicit precedence rule. Treat lexical coloring as provisional, preserve candidate interpretations in the future parser where appropriate, and investigate interpreter behavior before choosing a compatibility rule. Do not reject a loop solely because its verb is a built-in word.

## Original scaffold milestone (historical)

The TextMate grammar should highlight recipe structure and method vocabulary without pretending to validate complete programs. Include original fixtures for continuous prose, wrapped sentences, multiword names, optional metadata, multiple recipes, and incomplete editor input. The subsequent parser should distinguish syntax, semantic errors and interpreter-specific behavior.

No third-party grammar or interpreter implementation has been incorporated. Future compatibility profiles are deferred.
