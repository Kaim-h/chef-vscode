# Editing alpha testing

The alpha is an unpublished editing extension, not an interpreter. Do not use it as proof that a recipe runs correctly.

## Obtain a build

Open the successful Scaffold checks run for the commit you want to test. In its Artifacts section, download the chef-alpha artifact matching the commit SHA. Extract the outer ZIP. It contains chef.vsix, the equivalent extracted web extension directory, SHA256SUMS and BUILD.txt identifying the CI commit and run. Artifacts are retained for 14 days and may require signing in to GitHub. Use only a build from this repository whose full CI run passed. No Marketplace publishing or automatic installation is performed.

## Desktop

Clean-profile VSIX installation and the full desktop editor smoke suite passed on Linux with VS Code 1.90.2 in CI run 46503573073. This verifies the installed package, not just the development checkout.


In VS Code 1.90 or newer, open Extensions, select the More Actions menu, choose Install from VSIX, and select chef.vsix. Open a .chef file. Uninstall Chef via Extensions to remove it. Reload if prompted. For a later build with the same version, uninstall the previous build first if replacement does not occur.

## Browser

Automated provider tests passed in the locally served Chromium VS Code 1.90.2 web workbench. This does not prove installation in the production vscode.dev service.

Microsoft documents Developer: Install Extension From Location using an HTTPS server on localhost with a trusted certificate and cross-origin headers. See https://code.visualstudio.com/api/extension-guides/web-extensions#test-your-web-extension-in-vscodedev. This requires local setup. A hosted alternative must be verified against the actual browser security policy; GitHub Pages or raw GitHub URLs must not be assumed to work. Do not disable browser security or install untrusted certificates to get around this restriction. Standalone vscode.dev installation remains an open distribution issue; Codespaces now provides a tested browser-accessible alternative.

### Verified browser-accessible route: GitHub Codespaces

A Codespace is a remote development machine with a browser VS Code client, not standalone vscode.dev. Microsoft's remote extension documentation describes installing unpublished VSIX packages into connected remote windows: https://code.visualstudio.com/api/advanced-topics/remote-extensions#testing-your-extension-in-a-remote-environment.

If you choose to use a Codespace, download and extract the successful alpha artifact, open a Codespace for the repository in your browser, upload chef.vsix to its file explorer, and use Extensions: Install from VSIX in the command palette to select the uploaded package. If the command is unavailable, the remote terminal can try code --install-extension chef.vsix. No local terminal or local application installation is required. On 2026-11-30, the maintainer installed the run 46503573073 alpha in a real Codespace and confirmed highlighting and semantic breadcrumbs with a screenshot. The maintainer reported the other editing features working well, except for a missing-period diagnostic observation requiring reproduction. The exact installation command output and individual feature results were not captured separately.

Check your GitHub usage allowance and spending settings before creating a Codespace. Stop the Codespace when finished; storage can continue to count toward usage until deletion. Do not enable paid usage merely to test Chef. No Codespace is provisioned by this project.

For theme builds, upload the new VSIX, run `code --install-extension chef.vsix --force` in the remote terminal (using the actual uploaded filename), then run Developer: Reload Window and explicitly select Preferences: Color Theme > Chef Sorbet or another Chef theme. Installation does not change the active theme. The maintainer confirmed this procedure worked for the PR #7 alpha from run 46533236516 and expressed a preference for Bloom. Individual semantic edit and theme-switch checks were not separately reported.

## Manual usability checklist

Use an original scratch .chef file, not a graded assignment. Try highlighting and snippets, forward auxiliary recipe calls, hover on a declared ingredient, go-to-definition, repeated declarations, multiword ingredient completion, recipe-local suggestions, outline and folding. Remove the last Method sentence's final period, leaving the blank paragraph boundary intact, and restore it; check whether a warning appears and clears. A missing separator between two sentences may be interpreted as a single sentence; test that separately. On a build including PR #8, try `Add honey.` with no honey declaration, `Refridgerate.`, an unresolved auxiliary recipe, and a valid multiline instruction. Rename a declaration to repair its reference and check that the warning clears. Try the two missing-period examples in [Diagnostic behavior](diagnostics.md). For PR #9 builds, test a nested loop using Freeze/frozen and Grind/ground, and a less common AGID verb such as Overeat/overeaten. Test completion after until, F12 navigation in both directions or Chef: Jump to Matching Loop from the Command Palette or editor context menu, hover evidence, safe multiline folding, semantic loop roles and warning repair for an unmatched opening, unmatched closing and Set aside outside a loop. Unknown invented verbs should not be rejected merely for dictionary absence. Record actual diagnostic messages separately from whether a warning appeared. Try editing a recipe with no ingredients and an arbitrary loop verb. Record the build commit, editor version, expected and actual behavior and a minimal reproducer. Do not share private source in public bug reports.

## Known limitations

Builds including PR #8 publish structural parser issues and conservative instruction/reference warnings; older builds publish structural issues only. Ambiguous instructions are preserved rather than treated as resolved runtime semantics. Completion is limited to selected method contexts and single-line replacement; cross-file resolution, advanced diagnostics, interpreter execution, and debugging are deferred. PR #9 introduces safe multiline loop folding, boundary navigation and offline dictionary-based completion; ambiguity or search truncation can suppress results. Five optional dark themes are available; semantic ingredient and loop highlighting is conservative and does not establish executable validity. Large-document latency is not benchmarked. Browser-specific snippet UI and actual vscode.dev installation still require manual verification.

Initial maintainer feedback: insufficient color range is the main usability complaint; a missing-period diagnostic was also reported. Optional styling has since been implemented; PR #8 reproduces two diagnostic blind spots and introduces conservative warnings; the exact original alpha source remains unknown. Stop or delete the Codespace when no longer needed. Standalone vscode.dev remains unverified.
