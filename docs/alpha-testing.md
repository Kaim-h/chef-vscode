# Editing alpha testing

The alpha is an unpublished editing extension, not an interpreter. Do not use it as proof that a recipe runs correctly.

## Obtain a build

Open the successful Scaffold checks run for the commit you want to test. In its Artifacts section, download the chef-alpha artifact matching the commit SHA. Extract the outer ZIP. It contains chef.vsix, the equivalent extracted web extension directory, SHA256SUMS and BUILD.txt identifying the CI commit and run. Artifacts are retained for 14 days and may require signing in to GitHub. Use only a build from this repository whose full CI run passed. No Marketplace publishing or automatic installation is performed.

## Desktop

In VS Code 1.90 or newer, open Extensions, select the More Actions menu, choose Install from VSIX, and select chef.vsix. Open a .chef file. Uninstall Chef via Extensions to remove it. Reload if prompted. For a later build with the same version, uninstall the previous build first if replacement does not occur.

## Browser

Automated provider tests passed in the locally served Chromium VS Code 1.90.2 web workbench. This does not prove installation in the production vscode.dev service.

Microsoft documents Developer: Install Extension From Location using an HTTPS server on localhost with a trusted certificate and cross-origin headers. See https://code.visualstudio.com/api/extension-guides/web-extensions#test-your-web-extension-in-vscodedev. This requires local setup. A hosted alternative must be verified against the actual browser security policy; GitHub Pages or raw GitHub URLs must not be assumed to work. Do not disable browser security or install untrusted certificates to get around this restriction. A browser-only installation remains an open alpha checkpoint.

## Manual usability checklist

Use an original scratch .chef file, not a graded assignment. Try highlighting and snippets, forward auxiliary recipe calls, hover on a declared ingredient, go-to-definition, repeated declarations, multiword ingredient completion, recipe-local suggestions, outline and folding. Remove a Method sentence's final period and restore it; observe the warning clear. Try editing a recipe with no ingredients and an arbitrary loop verb. Record the build commit, editor version, expected and actual behavior and a minimal reproducer. Do not share private source in public bug reports.

## Known limitations

Only structural parser issues are published as diagnostics. Ambiguous instructions are preserved rather than treated as resolved runtime semantics. Completion is limited to selected method contexts and single-line replacement; cross-file resolution, loop folding, advanced diagnostics, interpreter execution, debugging and custom color presets are deferred. Large-document latency is not benchmarked. Browser-specific snippet UI and actual vscode.dev installation still require manual verification.

Pause feature development after installation is verified to collect maintainer feedback.
