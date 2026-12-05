# Diagnostic behavior

Static editor diagnostics are distinct from the built-in interpreter's compilation and runtime checks. These warnings describe evidence from the current parser and document-local symbol model, not guaranteed specification violations or runtime failures.

## Structural diagnostics

Missing titles, section headers or sentence periods, incomplete metadata, absent Method sections, unexpected paragraphs and section ordering issues are reported by the parser. Duplicate sections and missing ingredient names are errors; other structural issues are warnings. Recovery on malformed documents is heuristic.

## Instruction and reference warnings

| Code | Meaning |
| --- | --- |
| unrecognized-instruction | A terminated sentence has no recognized interpretation. |
| missing-ingredient | All recognized interpretations agree on the exact missing ingredient span, or a single explicit built-in interpretation has one missing operand and all other candidates are unsupported generic loop openings. |
| unresolved-reference | Every recognized interpretation has a missing reference, but a precise intended operand cannot safely be selected. The warning prompts checking names and punctuation. |
| missing-recipe | A missing recipe reference at an agreed span, or a single explicit auxiliary call with one missing title and only unsupported generic loop alternatives. |

A supported alternative suppresses missing-reference warnings even if other interpretations fail. Ambiguous but matching references count as supported. Uninitialized declared ingredients are not treated as missing. Ingredient lookup is recipe-local and provisionally case-preserving; recipe title lookup is document-wide and case-insensitive. No runtime or cross-file validation is implied. Incomplete sentences retain structural diagnostics but do not receive semantic warnings.

## Punctuation

The original specification requires blank paragraphs between sections and period-delimited Method sentences, with line breaks insignificant inside the Method. The two examples below assume a recipe declaring sugar and no ingredient whose name resembles the merged sentence.

```chef
Method.
Put sugar into mixing bowl
Add sugar.

Serves 1.
```

```chef
Method.
Put sugar into mixing bowl
Serves 1.
```

The first receives a possible-missing-period warning at the final character before the likely insertion point. The second still receives an unresolved-reference warning because it also lacks a paragraph boundary. Recovery tests candidate splits before capitalized words, on the same line or across lines. Both resulting instructions must have a declaration-supported built-in reading, the original sentence must have no supported reading, and exactly one split must qualify. Sentences longer than 2,048 UTF-16 code units or with more than 32 candidate boundaries are skipped. The AST is not rewritten; this is a suggestion, not a proven syntax error. The exact source of the maintainer's original alpha report was not captured, so these are reproduced blind spots rather than proof of the identical original bug.

Valid wrapped instructions and multiple sentences on a line remain supported. Because ingredient names and loop verbs can overlap ordinary instruction text, not every missing period is detectable; a declared instruction-shaped ingredient can support an alternative reading. The parser does not infer sentence boundaries from newlines.

## Loop structure warnings

| Code | Meaning |
| --- | --- |
| unmatched-loop-opening | No closing is paired with the opening in any retained exhaustive path. |
| unmatched-loop-closing | No opening is paired with the closing in any retained exhaustive path. |
| outside-loop-exit | Set aside has no enclosing loop in any retained exhaustive path. |

Warnings are suppressed if the recipe contains unresolved or incomplete instructions, relevant structural errors or a truncated search. Known dictionary forms and provisional spelling rules are positive evidence; unknown morphology never alone proves a mismatch; a separate informational hint covers likely regularization mistakes. Structurally paired verbs may still have unknown morphology. A balanced path does not establish runtime validity.

## Linguistic hints

A possible-participle-mismatch is informational, not a syntax error. Only agreed structural loop partners with known dictionary forms and an unmatched simple regularized ending (such as Freeze/freezed) qualify. The message lists known participles and acknowledges intentional custom forms. Unknown verb roots, other unusual endings, unresolved or truncated structures do not trigger it.

## Quick fixes

Chef offers individual Quick Fix actions for incomplete title/header/sentence periods, a unique possible missing period, and dictionary regularization hints. Actions preserve surrounding whitespace, present dictionary variants separately, and preserve ordinary uppercase/title-case spelling. They do not invent declarations or rewrite unknown custom verbs. Application rechecks the current document version, source range, replacement, language and active editor; stale actions are rejected rather than applying to a changed document. No automatic fixes or fix-all are offered.

## Initial runtime analysis

Potential uninitialized reads, empty-bowl arithmetic/pop operations and unchanged nonzero loop conditions are warnings, not interpreter results. Analysis requires a single balanced structural path, resolved unambiguous operands, no relevant structural errors and at most 2,048 instructions per recipe. It tracks the linear prefix only, stopping at the first loop, auxiliary call, termination or potential runtime failure. Take and successful Fold initialize values; Put and Add dry ingredients push values; Clean resets depth; arithmetic preserves depth. Auxiliary bowl depths start unknown. Mixed explicit/implicit bowl numbering suppresses bowl analysis. Loop hints require known nonzero condition, positive morphology evidence, no possible assignment/decrement of that condition in the body and no possible exit or auxiliary call. Unknown initial values, nested or later loops, complex control flow, dry-ingredient reads and interprocedural effects are not comprehensively analyzed.

## Deferred checks

Comprehensive negative morphology validation, full control-flow/dataflow analysis, interpreter compatibility and actual execution remain outside these warnings. PR #8 maintainer testing reported message mismatches despite passing diagnostic scenarios; classification and wording refinement remain open. Neither absence of diagnostics nor a successful editor test proves that a recipe runs.

The same cached semantic model is used by desktop and web providers. Diagnostics are cleared on edits and refreshed after a 200 ms debounce; close cancels pending work. Tests cover actual provider publication, source ranges, edits and language changes. See the PR checks for verification of each build and the alpha guide for manual evaluation.
