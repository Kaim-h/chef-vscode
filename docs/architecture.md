# Architecture

## Principles

- Treat Chef as a programming language: accurate diagnostics, predictable editor behavior and useful documentation.
- Literary fidelity is a primary design requirement: source should remain readable as a recipe. Completion and formatting should preserve natural culinary prose, not impose conventional programming layout.
- Preserve the original recipe format, including multiword ingredient names, prose, and methods that may span physical lines or contain several sentences on one line.
- Use the published Chef specification as the reference. Document ambiguities and interpreter-specific differences instead of silently extending the language.
- Use original implementation code and audit third-party licenses before incorporating code or dependencies.
- Keep optional culinary styling separate from language functionality.

## Layers

| Layer | Responsibility | Status |
| --- | --- | --- |
| Extension manifest and language configuration | File association and editor defaults | Initial scaffold |
| TextMate grammar | Fast lexical highlighting, including incomplete documents | Initial implementation |
| TypeScript parser | Recipe sections, declarations, instructions, source ranges and recovery | Initial implementation |
| Semantic model | Ingredient and recipe resolution, loop structure, semantic diagnostics | Initial implementation; conservative reference diagnostics |
| Editor providers | Completion, hover, definition, symbols, folding and structural/semantic diagnostics | Initial implementation |
| Runtime compiler and engine | Strict executable lowering, bounded native TypeScript execution, frames and utensils | Implemented |
| Execution driver and editor adapter | Cooperative scheduling, explicit run/cancel, snapshot, numeric input and output | Implemented |
| Inline debug adapter | Native VS Code debugging, stepping, breakpoints and read-only runtime inspection | Implemented |

The parser should be independent of VS Code so it can be tested using ordinary Node.js tests. Start with direct VS Code providers; introduce a language server only when there is a clear need. Keep TextMate tokenization separate from parsing and do not use highlighting as evidence that a program is valid.

## Parser foundation

The parser uses UTF-16 half-open ranges, retaining physical line endings and raw lexemes. Paragraph scanning precedes section recognition and sentence scanning. Method instructions retain independent candidates and ingredient-name alternatives; a candidate is not a resolved operation. Repeated declarations, implicit utensil ordinals, numeric lexemes and optional articles remain unresolved until semantic analysis. Unknown or incomplete sentences are retained rather than executed or silently discarded.

Recovery recognizes missing periods on section headers, but blank-line boundaries and title recognition remain heuristic for malformed documents. The current numeric grammar recognizes unsigned integers; other forms require compatibility evidence. Periods delimit method sentences; embedded periods in names remain an open question. Article-free loop candidates are intentionally broad. The separate runtime compiler gates execution; parser recovery alone does not establish executability. Full interpreter conformance is not claimed.

CI runs the parser directly using Node 22 type stripping and separately checks strict types with TypeScript 5.8.3, installed outside the repository with lifecycle scripts disabled. TypeScript is development-only; see its published Apache-2.0 license at https://github.com/microsoft/TypeScript/blob/v5.8.3/LICENSE.txt. No compiler is included in the extension. The editor integration uses a bundled ES2022 build as described below.

## Semantic foundation

The symbol index is document-wide for recipe titles and recipe-local for ingredients. Repeated ingredient declarations retain their history, with the last declaration effective, including its measurement and optional initial value. Ingredient keys collapse whitespace while preserving case provisionally; recipe keys also fold case, following the author's example. Duplicate recipe titles remain ambiguous rather than choosing a target without specification evidence. Missing names do not create symbols. These lookup policies are not interpreter conformance claims.

Reference binding and candidate assessment preserve original interpretations. Loop analysis explores declaration-preferred candidates with a default cap of 128 paths, tracks nested opening/closing relationships and innermost exit targets, and prefers balanced paths when the search is exhaustive. Unknown or incomplete instructions interrupt structural analysis; truncation does not establish a unique result. Morphology uses curated participles first, then filtered AGID 2016.01.19 data, then provisional regular spelling heuristics. All provide positive evidence only, not a validator; dictionary absence cannot prove a mismatch. Deterministic steps reuse path state; branching copies count against a default 100,000-unit work budget in addition to the path limit. This is a bounded search, not a wall-clock guarantee. The unified analyzeDocument interface falls back to local reference evidence when structural analysis is unavailable or unbalanced. Large-document latency remains unbenchmarked. The runtime compiler requires a unique exhaustive balanced interpretation and resolved operands; full morphology coverage is not claimed.

The semantic layer consumes the parser AST without depending on Node APIs, VS Code, a filesystem or process execution. Desktop and browser hosts share the language model; automated integration and published standalone vscode.dev installation have been verified separately.

## Editor runtime

Both main and browser entry points use dist/extension.js, a CommonJS bundle targeting ES2022 with vscode external (supplied by the extension host). Navigation, completion, structure, highlighting and diagnostics share a document-version cache invalidated on edits and close. Diagnostics combine parser issues with pure semanticIssues analysis, with duplicate sections and missing ingredient names as errors and remaining issues as warnings. Semantic warnings use local candidate evidence, not a particular loop path; any supported candidate suppresses missing-reference warnings. Refresh is debounced by 200 ms, stale diagnostics clear on content changes and close, and pending timers are disposed on deactivation. Loop boundary warnings require unanimity across exhaustive retained paths, and are suppressed for unresolved or malformed recipe contexts. No negative morphology or termination claims are published. See [Diagnostic behavior](diagnostics.md). No Node-specific APIs are used by extension code. Browser host tests are part of CI; a browser-targeted bundle alone is not proof of compatibility.

Build with npm run build using pinned esbuild 0.25.5 (MIT, published license: https://github.com/evanw/esbuild/blob/v0.25.5/LICENSE.md). CI separately type-checks editor source against @types/vscode 1.90.0 (MIT, https://www.npmjs.com/package/@types/vscode/v/1.90.0). These are build/test tools, not runtime packages. The esbuild npm installer uses its normal platform binary setup; type packages are installed with lifecycle scripts disabled. License declarations have been reviewed, not a complete transitive audit. The VSIX includes original TypeScript source and the generated bundle; the manifest retains the build command. No publishing is performed by CI.

The desktop smoke harness and Chromium web harness share the provider integration scenarios in tests/provider-checks.cjs. The web runner bundles the tests separately from the extension and checks UIKind.Web. CI uses @vscode/test-web 0.0.62 (MIT, https://github.com/microsoft/vscode-test-web/tree/v0.0.62), with its Playwright dependency and a pinned VS Code 1.90.2 commit. Browser binaries and testing tools are CI-only, not extension contents; transitive dependencies are not lockfile-pinned or fully audited. Desktop-only file association, snippet UI and screenshots remain in the desktop harness. Automated browser tests use a locally served workbench. Separately, published 0.1.1 has been installed and smoke-tested on standalone vscode.dev.

## Highlighting and linguistic knowledge

Coding is the primary editing use case. Balanced, restrained highlighting is the design reference; standard TextMate scopes leave actual colors to the active VS Code theme. The eighteen optional themes share the same grammar and semantic classifications, with general-purpose mappings and specialized Chef styles.

Numbers and ordinals retain numeric scopes. Units use the storage.modifier.unit family with dry, liquid, ambiguous, time and temperature subcategories; measure modifiers retain their own scope. This avoids default VS Code numeric coloring associated with keyword.other.unit while retaining independently themeable categories. A heaped or level modifier makes an otherwise ambiguous measure dry in the language model; lexical scopes describe the spelling, not the resolved runtime type. Exact colors and contrast remain theme-dependent.

TextMate recognizes candidate loop verbs heuristically. Semantic tokens color agreed structural loop boundary pairs and resolved ingredient references. Navigation and folding use the same boundary evidence; folding omits same-line loops and boundary lines shared with unrelated sentences. Completion separately analyzes the completed instruction prefix and requires unanimous innermost opening before suggesting participles. The offline morphology table contains 8,704 AGID roots and 9,026 forms, supplemented/overridden by curated entries and provisional regular spelling rules. See [data provenance and terms](../data/agid/NOTICE.md). Unknown words must not be rejected merely because they are absent from a dictionary. Regional spelling preferences and custom dictionary configuration remain future work, separate from interpreter compatibility.

## Tokenizer test tooling

The CI-only tokenizer harness uses Microsoft vscode-textmate 9.2.0 and vscode-oniguruma 2.0.1, both published under MIT (see https://www.npmjs.com/package/vscode-textmate and https://www.npmjs.com/package/vscode-oniguruma). Oniguruma includes upstream material covered by its notices. These packages are installed outside the extension tree with lifecycle scripts disabled; neither is distributed with the VSIX. MIT is compatible with GPL-3.0-only. This is a review of published license declarations, not a full audit of the embedded WASM or all CI tools. Any future redistribution requires checking the actual package notices.

## Compatibility policy

The original specification is the authoritative baseline. The native runtime uses that baseline with documented compatibility choices; interpreter-specific profiles remain optional future work. Document ambiguities explicitly. Later profiles should reuse the shared language model wherever practical, rather than fork the language. Build a documented compatibility matrix with reproducible examples when profiles are introduced. Pay special attention to loop verb matching, case sensitivity, optional articles, ingredient measures, auxiliary recipe calls and paragraph boundaries. Distinguish specification violations from runtime-specific warnings. See [Language reference](language-reference.md) for the initial specification review and unresolved syntax questions. No interpreter conformance is claimed.

## Execution and security

Running a recipe must be an explicit user action. Respect workspace trust; do not automatically execute code or download an interpreter. The native runtime and inline debugger use immutable source snapshots, a shared execution lease and bounded cooperative scheduling, without subprocesses or network access. See [execution design](execution-design.md) and [debugger design](debugger-design.md).

## Source layout

```text
syntaxes/       TextMate grammar
snippets/       Editor snippets
src/parser/     Lexer, AST and parser
src/semantic/   Symbol resolution and diagnostics
src/providers/  VS Code adapters
src/runtime/    Compiler, interpreter, driver and debug control
tests/          Fixtures and automated checks
examples/       Original sample recipes
docs/           Design and compatibility notes
```

See [interpreter compatibility](interpreter-compatibility.md) for verified probes and limitations.
