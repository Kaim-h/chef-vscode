# Roadmap

This is a proposed sequence, not a release schedule. Each milestone should be reviewed and tested before release.

## 0.1 — Language foundations

- [x] Register the Chef language and .chef files.
- [x] Add initial snippets and an example.
- [x] Conduct initial review of indexed original specification; see [Language reference](language-reference.md).
- [x] Implement and test TextMate highlighting for recipe structure and method sentences.
- [x] Verify editor behavior in VS Code on Linux.
- [x] Establish repeatable scaffold CI checks.
- [x] Verify extension packaging.

## 0.2 — Language intelligence

- [x] Implement an initial source-range-aware parser with error recovery.
- [x] Implement initial ingredient and auxiliary recipe resolution.
- [x] Preserve overlapping built-in and loop interpretations until semantic resolution.
- [x] Add five optional dark styling presets with distinct numeric and unit colors, shared typography and resolved ingredient reference highlighting (PR #7).
- [x] Implement initial completion, hover, go to definition, recipe symbols and folding.
- [x] Cover multiline methods, multiple sentences per line and malformed documents with fixtures.

## Alpha checkpoint — desktop and web

- [x] Implement the initial semantic model and editor providers for desktop and web hosts, including structural diagnostics.
- [x] Verify Chromium web host and desktop provider behavior with automated tests (PR #5).
- [x] Verify an unpublished browser-accessible installation in GitHub Codespaces (maintainer alpha test).
- [ ] Verify standalone vscode.dev installation separately; no longer a blocker for initial usability testing.
- [x] Provide and verify an installable desktop VSIX (CI run 46503573073).
- [x] Pause for initial maintainer usability testing; feedback received on color range and missing-period diagnostics.
- [x] Refine optional color styling; maintainer approved screenshots and Codespaces theme selection.
- [x] Reproduce two missing-period diagnostic blind spots in automated desktop/web fixtures; exact original alpha source unavailable.

## 0.3 — Linguistic intelligence and diagnostics

- [x] Add initial unrecognized-instruction and conservative unresolved-reference warnings (PR #8; verification recorded in PR checks).
- [x] Implement offline AGID-based participle evidence, conservative loop boundary warnings, completion, navigation, folding and semantic loop roles (PR #9; verification tracked in PR checks).
- [x] Initial bounded punctuation recovery, morphology hints, wording and quick fixes (PR #10; CI and 14/14 maintainer scenarios passed). Broader recovery and exact PR #8 message discrepancies remain follow-ups.
- [x] Initial bounded static runtime warnings for uninitialized reads, known-empty bowls and unchanged nonzero first-loop conditions (PR #10); comprehensive control-flow analysis remains deferred.
- [x] Document interpreter differences with verified native/Java fixtures (CI #194 and #197).
- [ ] Provide compatibility profiles where warranted.

## 0.4 — Styling and accessibility (PR #11)

- [x] Introduce five light counterparts, including Pastel Confection; maintainer approved core screenshots.
- [x] Preserve dark syntax palette identity; add coordinated editor interaction colors for all ten themes and verify contrast regression tests (CI #173).
- [x] Verify native theme picker preview and cancellation in Codespaces, and live interaction styling (22/22 maintainer scenarios; transient rendering glitch recovered and not reproduced).
- [ ] Explore restrained palettes and typography/customization guidance.

## 0.5 — Execution (PR #12)

- [x] Select a native, dependency-free TypeScript runtime as the primary execution architecture (maintainer decision).
- [x] Verify strict executable lowering, native runtime operations and bounded cooperative execution (CI #178, #181, #184, #189).
- [x] Document explicit numeric, morphology and output compatibility choices; compare pinned Java interpreter using seven reproducible fixtures (CI #194, #197).
- [ ] Evaluate optional external interpreter integration separately; not a prerequisite for native execution.
- [x] Implement an explicit Run Recipe command with input/output support (CI #189).
- [x] Verify interactive input, cancellation and error handling (CI #197 and Codespaces manual review at e8cd269).
- [ ] Independently verify Restricted Mode; unavailable in maintainer Codespaces review.
- [x] Complete deferred PR #11 full-name occurrence highlighting retest (5/5 scenarios passed).
- [x] Combined installed VSIX Codespaces acceptance at e8cd269: 22 passed, 0 failed, 1 skipped (Restricted Mode); initial stale installation resolved by reinstall.
- [ ] Retest filled active-line and occurrence backgrounds following maintainer styling feedback; preserve syntax colors across all ten presets.

## 0.6 — Debugging (PR #13)

- [ ] Investigate interpreter instrumentation and the Debug Adapter Protocol.
- [ ] Support breakpoints, stepping and ingredient inspection where feasible.
- [ ] Show mixing bowl and baking dish state.

## 0.7 — Literary tooling (PR #14)

- [ ] Culinary vocabulary assistance, regional/custom morphology, formatting, character previews and call hierarchy.

## 0.8 — Expanded theme families (proposed PR #15)

- [ ] Design literary/cookbook-inspired themes with restrained ink, paper and manuscript aesthetics, prose-first typography guidance, and readable semantic distinctions.
- [ ] Design conventional programming-editor themes with familiar, restrained syntax colors for users who prefer ordinary coding aesthetics over confectionery palettes.
- [ ] Explore dark and light variants of both families; agree on names, palette count and typography with maintainer before implementation.
- [ ] Preserve the ten existing presets; no automatic theme switching or bundled fonts. Verify contrast, live interaction states and desktop/web previews.

## 0.9 — Chef Theme Studio (proposed PR #16)

- [ ] Provide an accessible visual palette editor starting from any shipped preset, with per-role color and font-style controls for Chef syntax and supported editor interaction colors.
- [ ] Provide a live recipe preview, contrast feedback, reset and explicit apply/cancel behavior.
- [ ] Preserve existing user settings and unrelated customizations; scope overrides appropriately, synchronize TextMate and semantic colors, and test reversible edits.
- [ ] Support validated palette import/export; investigate portable named custom palettes without modifying installed extension files.
- [ ] Verify desktop and browser/Codespaces operation, keyboard accessibility and settings lifecycle; avoid runtime dependencies unless explicitly approved.
- [ ] Keep a general-purpose VS Code theme editor outside the initial Chef-specific scope.

## 1.0 — Release (proposed PR #17)

- [ ] Complete conformance and regression testing.
- [ ] Audit dependencies and GPL compatibility.
- [ ] Document installation, supported runtimes and limitations.
- [ ] Verify native Windows/macOS integration and standalone vscode.dev installation.
- [ ] Package and publish only after maintainer approval.
- [ ] Prepare a short demo and community announcement with transparent development credits; obtain maintainer approval before posting.

Additional theme families are optional choices and do not block language support.
