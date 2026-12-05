# Changelog

Notable changes to Chef for Visual Studio Code will be documented here.

## [0.2.0] - First regular release (planned)

- Refined general-purpose syntax coloring across all eighteen themes, including C++ qualified names and enum declarations, C# string interpolation and Java declaration/control-flow separation ([#20](https://github.com/thebentnib/chef-vscode/pull/20)).
- Added representative language fixtures, focused real-grammar assertions and reproducible comparisons against VS Code's built-in themes.
- Expanded the README visual showcase and added the original A Stack of Pancakes recipe ([#22](https://github.com/thebentnib/chef-vscode/pull/22)).
- Welcomed language-specific theme feedback and retained the existing palette values, Chef-specific styles, interpreter and debugger behavior.
- Prepared the regular Marketplace channel; active feature development is paused after this milestone.

### Verification and limitations

The theme refinement passed its [PR CI run](https://github.com/thebentnib/chef-vscode/actions/runs/47569292884), including desktop and web tests, installed-package checks and the focused visual matrix. The maintainer reviewed the visual artifacts and accepted the current treatment for this milestone. Fresh release-candidate CI and publication approval are required separately. Full manual debugger acceptance, independent Restricted Mode verification, native Windows/macOS integration and large-document benchmarking remain outstanding. Full interpreter conformance and exhaustive theme accessibility are not claimed.

## [0.1.1] — Theme compatibility fix (pre-release)

- Fixed incomplete syntax highlighting outside Chef files across all eighteen bundled themes ([#19](https://github.com/thebentnib/chef-vscode/issues/19)).
- Added general-purpose TextMate and semantic token mappings while preserving specialized Chef syntax styles and existing palette colors.
- Added regression coverage using representative built-in language grammars across all eighteen themes.
- Themes remain global VS Code color themes; selecting one is optional.

### Verification

Local automated tests and manual comparisons across 23 languages passed or passed with non-blocking visual observations. TOML was excluded because no grammar was active. Chef highlighting was also checked with an external theme. Automated Chromium web integration passed for the theme-fix implementation. Direct installation of this unpublished build into standalone vscode.dev was blocked by its hosting security policy; Marketplace installation and smoke testing of 0.1.1 were pending at that checkpoint.

Post-publication verification (2026-12-04): I installed and ran published 0.1.1 on standalone vscode.dev, checked the samples in Sorbet and performed a partial manual debugger smoke test covering breakpoints, stepping into an auxiliary recipe, ingredient and bowl inspection, and call-stack display. Full manual debugger acceptance, native Windows/macOS integration and independent Restricted Mode verification remain outstanding.

## [0.1.0] — Initial public beta (pre-release)

The first public beta includes the language support, interpreter, debugger and themes developed throughout the alpha.

### Language support

- Language registration for `.chef` files.
- Syntax and semantic highlighting.
- Recipe and instruction snippets.
- Context-aware completions.
- Ingredient and auxiliary recipe resolution.
- Hover information and go-to-definition navigation.
- Document outlines and folding.
- Matching-loop navigation.
- Offline recognition of regular and irregular loop participles.
- Structural diagnostics, punctuation recovery and targeted quick fixes.
- Conservative static runtime warnings.

### Interpreter

- Built-in Chef interpreter with no external runtime dependencies.
- Execution of saved and unsaved recipes.
- Support for auxiliary recipes, nested loops and numbered utensils.
- Integer arithmetic and character output.
- Interactive numeric input.
- Dedicated Chef Output channel.
- Execution cancellation and resource limits.
- Documented interpreter compatibility choices.

### Debugger

- Integration with VS Code's native debugging interface.
- Breakpoints and instruction-level stepping.
- Step into, over and out of auxiliary recipes.
- Call stack inspection.
- Inspection of ingredients, mixing bowls and baking dishes.
- Pause, continue and terminate controls.
- Runtime exception reporting.

### Themes

Eighteen optional editor themes across three families:

- **Confectionery:** Bloom, Blossom, Sorbet, Sherbet, Bonbon and Gumdrop.
- **Literary:** Mulberry, Vellum, Slate, Parchment, Indigo and Papyrus.
- **Classic:** Graphite, Chalk, Charcoal, Ivory, Obsidian and Alabaster.

All three families include light and dark variants, with coordinated syntax and editor interaction colors.

Themes are selected through the standard VS Code theme picker. Installing the extension does not change the active theme.

### Examples and documentation

- Example recipes for exploring language support and execution.
- Documentation covering the interpreter, debugger, diagnostics and architecture.
- Installation and testing guidance.
- Development roadmap and contribution guidelines.

### Changes since the alpha

- Updated extension name, description and Marketplace keywords.
- Cookbook extension icon.
- Consolidated theme naming and retired earlier standalone palettes.
- Expanded source and license checks for packaged builds.
- Updated documentation to reflect native execution, debugging and all eighteen themes.

### Known limitations

- Language resolution is currently limited to individual documents.
- Full interpreter conformance is not claimed.
- Some grammatical ambiguities and malformed recipes may require manual correction.
- Execution and debugging require workspace trust.
- Only one recipe session can run at a time.
- Standalone vscode.dev installation and manual debugger acceptance remained outstanding at this release checkpoint; see the subsequent 0.1.1 verification note.
- Independent Restricted Mode verification and native Windows and macOS testing remain outstanding.

### Verification

Automated tests cover language support, interpreter behavior, native debugging, desktop Linux integration, Chromium web integration and VSIX packaging.

The extension has no npm runtime dependencies.

## Earlier development

Earlier alpha builds and development milestones are documented in the repository's [roadmap](docs/roadmap.md), [pull requests](https://github.com/thebentnib/chef-vscode/pulls?q=is%3Apr) and [commit history](https://github.com/thebentnib/chef-vscode/commits/main/).
