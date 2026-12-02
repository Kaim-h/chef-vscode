# Chef for Visual Studio Code

Language support for Chef, the culinary esoteric programming language designed by David Morgan-Mar in 2002.

## Project status

Early editing and execution alpha. The extension recognizes `.chef` files, provides snippets and TextMate highlighting, and includes initial hover, go-to-definition, context-aware completion, outline, folding, structural diagnostics and conservative instruction/reference and loop warnings. Loop boundary navigation (including Chef: Jump to Matching Loop in the Command Palette and editor context menu), folding, semantic role highlighting and contextual participle completion use a shared semantic model. Desktop and Chromium web provider integration have passed automated tests on VS Code 1.90.2. The native TypeScript execution alpha runs Chef recipes without an external interpreter; full interpreter conformance is not established. See [Diagnostic behavior](docs/diagnostics.md) for warning meanings and limitations. An unpublished VSIX has passed clean-profile desktop installation tests, and initial maintainer testing in GitHub Codespaces confirmed browser-accessible editing. Standalone vscode.dev installation is not yet verified. See [Alpha testing](docs/alpha-testing.md) for installation and limitations.

## Running recipes

Open a Chef document in a trusted workspace and choose **Chef: Run Recipe** from the Command Palette or the editor play button. Execution uses the current document snapshot, including unsaved edits. The Chef Output channel displays program output and execution messages. Take prompts for one or more whitespace-separated signed integers; Escape cancels the run. Use **Chef: Cancel Recipe** to stop execution. Only one run is active at a time. No shell, external interpreter, network access or automatic execution is involved. Restricted Mode retains editing support but blocks execution. See [Execution design](docs/execution-design.md) for the strict initial profile, limits and compatibility choices. Debugging is not yet implemented.

Try `examples/midnight-at-the-patisserie.chef` for four recipes, nested irregular loops, scope isolation and multi-dish output: `Hi!` followed by a newline and `1 2 2 1 3 3 1 4 4 12 ` (including trailing space). Try `examples/refrigerator-sorbet.chef` for two numeric inputs; entering `20` fruit and `2` guests produces total `41 ` and per-guest `20 ` followed by a newline.

## Color themes

Choose a theme explicitly using **Preferences: Color Theme**. Chef Sorbet is a suggested starting point, not an automatically applied theme. Explore eighteen optional themes in three families and choose whichever looks best to you.

| Family | Dark | Light |
| --- | --- | --- |
| Confectionery | Bloom | Blossom |
| Confectionery | Sorbet | Sherbet |
| Confectionery | Bonbon | Gumdrop |
| Literary | Mulberry | Vellum |
| Literary | Slate | Parchment |
| Literary | Indigo | Papyrus |
| Classic | Graphite | Chalk |
| Classic | Charcoal | Ivory |
| Classic | Obsidian | Alabaster |

Every name has the prefix Chef. Prismatic and Orchard and their light counterparts are retired. Earlier alpha labels have been replaced by distinct names; if your selected theme is no longer available, explicitly choose its counterpart (Bloom Light is now Blossom, Neon Confection is Bonbon, Pastel Confection is Gumdrop, and Sorbet Light is Sherbet). Installing Chef does not automatically switch your active theme or rewrite settings.

The literary family uses botanical, aubergine and ink-blue dark backgrounds with distinct paper tones in light mode. Classic uses slate, neutral charcoal and deeper blue-black dark backgrounds, and warmer neutral light backgrounds. The collection offers a range of color intensities without ranking them in the picker. Bloom was softened; Sorbet and the former Neon/Pastel palettes retain their existing syntax colors.

Palette data lives in `themes/palettes.json`; interaction colors in `themes/editor-colors.json`. Run `npm run generate:themes` after editing. The themes customize editor foreground/background, Chef syntax, line numbers, selections, filled active-line and occurrence highlights and diagnostic colors, not the entire workbench. Perceptual color-distance and chroma checks supplement contrast tests for five revised light palettes. Automated contrast checks cover the base editor and individual occurrence fills composited over the active line or editor background, not every possible overlay combination or full workbench accessibility. Resolved ingredient references and structurally paired loop roles receive semantic highlighting when enabled by the active theme. Maple Mono is an optional typeface; choose a locally available font through editor.fontFamily if desired. No font is bundled.

## Development transparency

This project is human-directed and substantially AI-developed. Most of its initial implementation is generated using AI, which also contributes to architectural proposals, testing, documentation and code review.

The maintainer establishes objectives, evaluates design decisions, directs development and determines which changes are accepted. AI-generated contributions are subject to the same quality, licensing and verification requirements as human-written contributions.

See [Development transparency](docs/development-transparency.md) for the scope of AI involvement and review limitations.

## Development

Open this repository in VS Code, then press F5 to launch the Extension Development Host using the supplied launch configuration. Open `examples/sweetened-butter.chef` in the new window and check that the language mode is Chef. Test snippets by typing `chef-recipe`, `chef-put` or `chef-pour` and invoking completion.

The extension has no npm runtime dependencies. Run `npm run build` before launching the development host and `npm test` with Node.js 22 or later for parser and semantic tests. CI checks types and tokenization, runs desktop and Chromium web integration tests on VS Code 1.90.2, and packages a VSIX using Microsoft's external `@vscode/vsce` tool. Build and test tools are not shipped with the extension. See the pull request checks for actual results; no interpreter conformance is implied.

## References

- [Chef language specification](https://www.dangermouse.net/esoteric/chef.html)
- [Chef on Esolang](https://esolangs.org/wiki/Chef)
- [Architecture](docs/architecture.md)
- [Roadmap](docs/roadmap.md)
- [Contributing](CONTRIBUTING.md)

Chef is credited to David Morgan-Mar. This independent project is not affiliated with the language's creator or Chef Infra.

## License

Original extension software: GNU General Public License v3.0 (GPL-3.0-only). See [LICENSE](LICENSE). The bundled English morphology data is derived from AGID 2016.01.19 and retains its upstream terms. **Copyright 2000-2016 and 2000-2014 Kevin Atkinson; WordNet 1.6 Copyright 1997 Princeton University; UK Advanced Cryptics Dictionary Copyright (c) J Ross Beresford 1993-1999. All Rights Reserved where applicable.** See [third-party data notices](data/agid/NOTICE.md) and the [complete upstream README](data/agid/README). No external dictionary lookup or telemetry is required.
