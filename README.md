# Chef for Visual Studio Code

**Write recipes. Run programs. Make something deliciously esoteric.**

Chef is an esoteric programming language designed by David Morgan-Mar in 2002, in which programs resemble cooking recipes. This extension brings Chef to VS Code, with language-aware editing, a built-in interpreter, native debugging and eighteen optional color themes.

> **Unpublished alpha:** Desktop Linux development and installed VSIX tests, and Chromium web-host tests, cover editing, execution and native debugging (VS Code 1.90.2). Editing and execution have also been tested manually in Codespaces. Standalone vscode.dev installation, manual debugger acceptance, native Windows/macOS testing and full interpreter conformance remain outstanding.

## On the menu

- **Write:** Syntax highlighting, snippets and context-aware completions, including loop participles.
- **Explore:** Hover information, go to definition, recipe outline, folding and matching-loop navigation.
- **Check:** Structural diagnostics, conservative warnings and targeted quick fixes.
- **Run:** Execute recipes directly in VS Code, without an external interpreter.
- **Debug:** Set breakpoints, step through instructions and inspect ingredients, mixing bowls and baking dishes using VS Code's native debugger.
- **Personalize:** Choose from eighteen dark and light themes, without changing your existing theme automatically.

## Getting started

1. Follow the [alpha installation guide](docs/alpha-testing.md).
2. Open a file ending in `.chef` (or create one).
3. Write your recipe, or try one of the examples below.
4. In a trusted workspace, click the editor's play button or select **Chef: Run Recipe** from the Command Palette.

Program output appears in the **Chef** Output channel. You can run unsaved changes, too. When a recipe asks for numeric input, enter one or more signed integers separated by spaces. Press Escape to cancel an input prompt, or use **Chef: Cancel Recipe** to stop a run.

To debug, choose **Chef: Debug Recipe** from the Command Palette or editor context menu. The debugger starts paused at the first executable instruction. Use the Run and Debug view to inspect state and step through the recipe. Debugging uses the current document snapshot, including unsaved changes.

### A taste of Chef

```chef
A Little Greeting.

Ingredients.
72 ml chocolate
105 ml cream
33 ml syrup

Method.
Put syrup into mixing bowl.
Put cream into mixing bowl.
Put chocolate into mixing bowl.
Pour contents of the mixing bowl into the baking dish.

Serves 1.
```

This recipe prints `Hi!`. Liquid values become Unicode characters; dry values are printed as numbers in the current execution profile.

Explore more substantial recipes:

| Recipe | What to try |
| --- | --- |
| [Midnight at the Patisserie](examples/midnight-at-the-patisserie.chef) | Nested loops, auxiliary recipes and multiple baking dishes |
| [Refrigerator Sorbet](examples/refrigerator-sorbet.chef) | Interactive input; try 20 fruit and 2 guests |
| [Sweetened Butter](examples/sweetened-butter.chef) | A small editing example |

## A palette for every kitchen

From playful confectionery colors to literary paper tones and understated classics, pick whichever feels right for your editor.

| Family | Dark | Light |
| --- | --- | --- |
| Confectionery | Bloom | Blossom |
| | Sorbet | Sherbet |
| | Bonbon | Gumdrop |
| Literary | Mulberry | Vellum |
| | Slate | Parchment |
| | Indigo | Papyrus |
| Classic | Graphite | Chalk |
| | Charcoal | Ivory |
| | Obsidian | Alabaster |

Open **Preferences: Color Theme** and search for Chef. Sorbet is a suggested starting point. All themes include coordinated syntax colors, selections, active-line and occurrence highlights, and diagnostic colors. They style the editor, not the entire workbench.

Maple Mono is an optional font pairing if you already have it installed; no font is bundled.

Earlier alpha theme names have changed, and Prismatic and Orchard were retired. If an old selection is unavailable, choose another theme explicitly. Installing Chef never rewrites your theme settings.

## What's cooking next?

The next milestone is a browser-accessible beta, focused on reliable editing, execution, native debugging and the existing themes. Optional literary assistance is deferred until after beta; a visual theme editor is not currently planned and would depend on community demand. See the [roadmap](docs/roadmap.md).

## Good to know

Chef runs one recipe session at a time, using a snapshot of the current document. Execution and debugging require workspace trust; editing is designed to remain available in Restricted Mode (independent manual verification outstanding). There is no automatic execution, shell invocation, external interpreter or network lookup. The current interpreter has explicit resource limits and compatibility choices.

For details, see [execution design](docs/execution-design.md), [interpreter compatibility](docs/interpreter-compatibility.md), and [diagnostic behavior](docs/diagnostics.md). Theme contrast checks cover the base editor and individual interaction overlays, not full workbench accessibility or every possible overlay combination. Perceptual color-distance checks supplement contrast tests for five revised light palettes.

## Contributing and development

Open the repository in VS Code. With Node.js 22 or later, run `npm run build` and `npm test`, then use F5 to launch the Extension Development Host. Try the snippets `chef-recipe`, `chef-put` and `chef-pour`.

The extension has no npm runtime dependencies. CI checks types, parser and runtime behavior, tokenization, desktop and Chromium web integration on VS Code 1.90.2, and unpublished VSIX packaging. Build and test tools are not bundled; the original source, generators and build configuration accompany the extension. Palette definitions are in `themes/palettes.json` and `themes/editor-colors.json`; regenerate with `npm run generate:themes`. The extension icon is authored as a 64×64 pixel matrix in `assets/icon-pixels.json`; use `npm run generate:icon` to regenerate the committed 256×256 PNG without interpolation. `node scripts/generate-icon.cjs --check` verifies byte identity.

- [Contributing guide](CONTRIBUTING.md)
- [Architecture](docs/architecture.md)
- [Roadmap](docs/roadmap.md)

## Development transparency

This project is human-directed and substantially AI-developed. AI generates much of the initial implementation and contributes to architectural proposals, testing, documentation and review. The maintainer sets objectives, evaluates design decisions and approves changes. AI-generated contributions are subject to the same quality, licensing and verification requirements as human-written contributions.

See [development transparency](docs/development-transparency.md) for the scope of AI involvement and review limitations.

## About Chef

Read the [original Chef specification](https://www.dangermouse.net/esoteric/chef.html) or explore [Chef on Esolang](https://esolangs.org/wiki/Chef).

Chef is credited to David Morgan-Mar. This independent project is not affiliated with the language's creator or Chef Infra.

## License

Original extension software: GNU General Public License v3.0 (GPL-3.0-only). See [LICENSE](LICENSE). The bundled English morphology data is derived from AGID 2016.01.19 and retains its upstream terms. **Copyright 2000-2016 and 2000-2014 Kevin Atkinson; WordNet 1.6 Copyright 1997 Princeton University; UK Advanced Cryptics Dictionary Copyright (c) J Ross Beresford 1993-1999. All Rights Reserved where applicable.** See [third-party data notices](data/agid/NOTICE.md) and the [complete upstream README](data/agid/README). No external dictionary lookup or telemetry is required.
