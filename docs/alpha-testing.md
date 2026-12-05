# Unpublished build testing

Chef now includes editing, native execution, debugging and eighteen optional themes. For published builds, use the Marketplace installation route described in the [README](../README.md). Version 0.2.0 is prepared for the regular channel; 0.1.x was distributed as pre-release. This guide also covers unpublished development builds. Full interpreter conformance is not claimed.

## Obtain a build

Open a successful [Scaffold checks run](https://github.com/thebentnib/chef-vscode/actions). Download the chef-release artifact for the desired release candidate (chef-beta or chef-alpha for earlier builds), extract the outer ZIP, and check BUILD.txt and SHA256SUMS. It contains chef.vsix and the equivalent extracted web extension. Artifacts are retained for 14 days; GitHub sign-in may be required. Use only a build with all CI jobs passed.

## Desktop installation

VS Code 1.90 or newer: open Extensions, choose More Actions > Install from VSIX and select chef.vsix. Reload if prompted. Open a .chef file. For an alpha installed before the publisher rename, uninstall Kaim-h.chef-vscode before installing the new thebentnib.chef-vscode identity. Uninstall via Extensions to remove Chef. If replacing an alpha with the same version does not work, uninstall and reinstall.

CI #244 and post-merge #245 verify development and installed VSIX behavior on Linux VS Code 1.90.2, including native debugging. Native Windows/macOS testing remains outstanding.

## Browser installation status

Chromium tests on the locally served VS Code 1.90.2 web workbench passed, including native debugging. This does not establish production vscode.dev installation. The Marketplace is the intended standalone installation route. I subsequently confirmed installation of published 0.1.1 on standalone vscode.dev. Full manual acceptance remains outstanding.

Microsoft documents [Developer: Install Extension From Location](https://code.visualstudio.com/api/extension-guides/web-extensions#test-your-web-extension-in-vscodedev) for development with an HTTPS server, trusted certificate and cross-origin headers. Do not assume raw GitHub or GitHub Pages URLs work; do not bypass browser security.

## Manual checks

- Editing: test snippets, ingredient/recipe hover, navigation, completions, outline, folding, unknown ingredient warnings, punctuation recovery, nested loop matching (Freeze/frozen, Grind/ground), and quick-fix repair. See [diagnostic behavior](diagnostics.md).
- Execution: in a trusted workspace run the examples, check expected output, valid and invalid integer input, input cancellation, runtime errors and recovery. See [interpreter compatibility](interpreter-compatibility.md).
- Debugging: set a breakpoint on an executable instruction, launch Chef: Debug Recipe, inspect variables, step into/over/out of an auxiliary recipe, continue, terminate and verify normal execution recovery. Test unsaved snapshots and input cancellation. A partial manual smoke test on standalone vscode.dev with 0.1.1 observed breakpoint registration, instruction stepping, entry into an auxiliary recipe, ingredient and mixing-bowl inspection, and two call frames. Full manual acceptance (including step out, termination/recovery and input cancellation) remains outstanding.
- Themes: choose Preferences: Color Theme and search Chef. Preview, cancel, select and reload. All eighteen themes are optional; installation never switches the active theme.
- Restricted Mode: verify editing remains usable and execution/debug launch are blocked. Independent manual verification outstanding.
- Report build commit, editor version, platform, exact steps, expected/actual behavior and a minimal original recipe. Do not disclose private source.

## Known limitations

Single-document resolution; conservative ambiguity/morphology and punctuation recovery; bounded runtime and integer semantics; no full interpreter conformance or large-document latency benchmark. See [execution design](execution-design.md), [debugger design](debugger-design.md) and [roadmap](roadmap.md). If another Chef language extension interferes with highlighting, temporarily disable it and reload to isolate the issue.

## Historical alpha installation evidence

The following earlier browser installation notes are retained for provenance; their feature counts and build references describe those earlier snapshots, not the current alpha.

### Earlier browser notes

Automated provider tests passed in the locally served Chromium VS Code 1.90.2 web workbench. This does not prove installation in the production vscode.dev service.

Microsoft documents Developer: Install Extension From Location using an HTTPS server on localhost with a trusted certificate and cross-origin headers. See https://code.visualstudio.com/api/extension-guides/web-extensions#test-your-web-extension-in-vscodedev. This requires local setup. A hosted alternative must be verified against the actual browser security policy; GitHub Pages or raw GitHub URLs must not be assumed to work. Do not disable browser security or install untrusted certificates to get around this restriction. Standalone vscode.dev installation remains an open distribution issue; Codespaces now provides a tested browser-accessible alternative.

### Verified browser-accessible route: GitHub Codespaces

A Codespace is a remote development machine with a browser VS Code client, not standalone vscode.dev. Microsoft's remote extension documentation describes installing unpublished VSIX packages into connected remote windows: https://code.visualstudio.com/api/advanced-topics/remote-extensions#testing-your-extension-in-a-remote-environment.

If you choose to use a Codespace, download and extract the successful alpha artifact, open a Codespace for the repository in your browser, upload chef.vsix to its file explorer, and use Extensions: Install from VSIX in the command palette to select the uploaded package. If the command is unavailable, the remote terminal can try code --install-extension chef.vsix. No local terminal or local application installation is required. On 2026-11-30, I installed the run 46503573073 alpha in a real Codespace and confirmed highlighting and semantic breadcrumbs with a screenshot. I reported the other editing features working well, except for a missing-period diagnostic observation requiring reproduction. The exact installation command output and individual feature results were not captured separately.

Check your GitHub usage allowance and spending settings before creating a Codespace. Stop the Codespace when finished; storage can continue to count toward usage until deletion. Do not enable paid usage merely to test Chef. No Codespace is provisioned by this project.

For theme builds, upload the new VSIX, run `code --install-extension chef.vsix --force` in the remote terminal (using the actual uploaded filename), then run Developer: Reload Window and explicitly select Preferences: Color Theme > Chef Sorbet or another Chef theme. Installation does not change the active theme. I confirmed this procedure worked for the PR #7 alpha from run 46533236516 and expressed a preference for Bloom. Individual semantic edit and theme-switch checks were not separately reported.

