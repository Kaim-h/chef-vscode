# Browser-accessible beta readiness — PR #15

Scope: prepare existing editing, execution, native debugging and eighteen themes for public beta. Literary tools deferred; Theme Studio shelved. No Marketplace account creation, token handling, publishing, paid provisioning, announcement, or merge authorized by this plan.

## Verified baseline

Maintainer merged PR #14 at d4b90e70c81411b646e5dccfc451640bf6c6c6c4. [Post-merge CI #245](https://github.com/thebentnib/chef-vscode/actions/runs/46979952088) completed successfully in all three jobs. [PR CI #244](https://github.com/thebentnib/chef-vscode/actions/runs/46978450283) explicitly logged the native debugger suite passing in development desktop, installed VSIX desktop and Chromium web. Alpha artifact 15658621558 and theme preview artifact 15658406834 exist for #245; their contents were not independently downloaded in this audit. This does not establish production vscode.dev installation, manual debugger acceptance, Restricted Mode acceptance or native Windows/macOS testing.

## Checkpoints

- 15.1 Readiness audit and corrections: reconcile stale documentation, verify package inventory and licenses, strengthen notice and corresponding-source checks.
- 15.2 CI efficiency: use measured logs; preserve full test/packaging coverage and pinned editor version; do not hide failures.
- 15.3 Presentation: propose discoverable display name (Chef — Esoteric Programming Language), truthful description, keywords, original icon and verified screenshots, changelog. Review presentation with maintainer. No competitor code or assets incorporated.
- 15.4 Distribution: verify official pre-release packaging/versioning and browser installation route; proposed version 0.1.0, not yet approved or set. Document installation and publisher setup, no credentials committed.
- 15.5 Pre-publication verification: exact-head CI, package inventory and evidence, limitations, explicit maintainer release decision. Publication is separate from PR merge. Standalone browser acceptance may require a published beta; distinguish pre-publication verification from post-publication smoke tests before wider promotion.

## Initial audit findings

- Manifest has publisher thebentnib, name chef-vscode, GPL-3.0-only, version 0.0.1, VS Code ^1.90.0, same main/browser bundle, no declared dependencies. Current display name Chef risks confusion with Chef Infra; no icon or keywords yet.
- Original code is GPL-3.0-only; AGID 2016.01.19 derivative retains upstream terms. Reviewed complete tracked AGID README and NOTICE: copyright/permission/disclaimer preservation, WordNet publicity restriction, UK Advanced Cryptics Dictionary prominent notice and verbatim text, public-domain sources and credits. Keep README and NOTICE verbatim where required, retain original data provenance and generator. This is a bounded licensing review, not legal certification or an independent provenance audit of every line.
- Current .vscodeignore retains src, scripts, data, LICENSE and docs but excludes tsconfig files, tests and examples. Review corresponding source/build instructions for GPL distribution; ensure archive includes required notices, full preferred modification sources and build scripts. Check CI-only Java comparison checkout is absent from package. Existing package check asserts selected source files and license but does not explicitly assert AGID notice bytes or complete source inventory. Actual ZIP audit still required.
- No tracked font/icon image assets found in baseline tree. Maple Mono is optional, not bundled. Any new icon/screenshots must have clear provenance.
- Alpha guide still describes an editing-only extension, deferred runtime/debugging and five themes; correct current guide while preserving dated historical evidence. README should reflect verified debugger and distinguish automated web host from real vscode.dev.
- Restricted Mode manual check outstanding; no false pass. Interpreter compatibility limitations documented separately; no full conformance claim.
- Source Guy listing reportedly advertises syntax highlighting; maintainer observed 88 installs. No independently verified implementation or current count. Avoid comparative superlatives or first/only claims. Position around actual features and verified platforms.

## Release boundary

Do not publish or promise public browser installation until actual access is checked. Record publisher identity, package version and checksum, exact source revision, CI evidence, license notices and maintainer authorization. Public beta should clearly describe known limitations and invite reproducible feedback. No new runtime dependencies planned.

## 15.1 implementation candidate

Commits b78be9c, 8b675ad, 3fe90c2 and b9e36d9 retain build configuration and examples, explicitly exclude the CI-only Java comparison checkout, and check every tracked source/generator/data/theme/example/grammar/snippet/build-config file byte-for-byte against its VSIX member. AGID README and NOTICE and the GPL text must be present and unchanged. Package manifest must retain GPL-3.0-only, shared main/browser entry and no runtime dependencies. Updated README and current alpha guide document native debugger, renamed extension identity and verification boundaries. Historical installation evidence remains in the guide and Git history. Initial PR CI #246 passed; the new package assertions and docs require fresh exact-head CI. This remains a bounded licensing and distribution audit, not legal certification. Branding remains unselected; discuss name, icon and keywords with maintainer before changes.

## 15.1 verified; 15.3 icon study preserved early

[CI #248](https://github.com/thebentnib/chef-vscode/actions/runs/46989559617) passed all three jobs at 7ce0b848299871bbc5d88a306f1766276977729a, including the new source/data/notice byte checks and installed VSIX debugger checks. The bounded 15.1 audit is complete; legal certification and broader independent provenance review are not claimed. 15.2 CI efficiency remains pending (most recent measured #246: test 18s, desktop 125s, web 140s; web pass marker to cleanup ~70s). The maintainer approved the 15.3a display name Chef — Esoteric Programming Language, description “Write, run and debug Chef recipes. Intelligent language support, a built-in interpreter and eighteen optional color themes for desktop and web.” and keywords chef, esolang, esoteric, esoteric programming, interpreter, debugger, syntax highlighting, recipe, language support, web. Metadata not yet changed; verify Marketplace constraints before applying.

Unfinished 15.3b cookbook study at [assets/icon-study/pixels.json](../assets/icon-study/pixels.json) and [native PNG](../assets/icon-study/book-64.png). Exact 64×64 pixel grid, 20 declared colors / 13 used; row letters map to named hex colors. Preserved local study exactly in compact row form, not approved final art. User chose the red/gold enchanted cookbook with whimsical parchment ribbons, red heart, sparkles and warm cream frame from the generated three-icon concept sheet. References are in the separate handoff bundle, not distributed assets. Refine the silhouette, gold corner fittings, spine bands, cover culinary emblem, then ornamental background. Explicit pixels, no AA/gradients/random near-colors; begin 64×64, move to 128×128 only if fidelity requires it. Export 256×256 with integer nearest-neighbor scaling, review small sizes and obtain visual approval before manifest integration. Preserve earlier study; no franchise assets. No final icon or generator wired into the package yet. The study directory is excluded from VSIX. See handoff for detailed artistic direction and asset references.
