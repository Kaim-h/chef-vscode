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
- [ ] Improve ambiguous instruction recovery, morphology mismatch classification, wording and quick fixes; PR #8 manual message mismatches remain a follow-up.
- [ ] Warn conservatively about potential nontermination using condition changes, decrement targets and alternative exits; distinguish unknown runtime behavior.
- [ ] Document interpreter differences with verified fixtures.
- [ ] Provide compatibility profiles where warranted.

## 0.4 — Styling and accessibility (PR #11)

- [ ] Introduce light counterparts to the five existing dark themes.
- [ ] Preserve dark palette identity; review contrast and semantic highlighting.
- [ ] Explore restrained palettes and typography/customization guidance.

## 0.5 — Execution (PR #12)

- [ ] Select and configure an external interpreter.
- [ ] Implement an explicit Run Recipe command with input/output support.
- [ ] Verify workspace trust, cancellation and error handling.

## 0.6 — Debugging (PR #13)

- [ ] Investigate interpreter instrumentation and the Debug Adapter Protocol.
- [ ] Support breakpoints, stepping and ingredient inspection where feasible.
- [ ] Show mixing bowl and baking dish state.

## 0.7 — Literary tooling (PR #14)

- [ ] Culinary vocabulary assistance, regional/custom morphology, formatting, character previews and call hierarchy.

## 1.0 — Release (PR #15)

- [ ] Complete conformance and regression testing.
- [ ] Audit dependencies and GPL compatibility.
- [ ] Document installation, supported runtimes and limitations.
- [ ] Verify native Windows/macOS integration and standalone vscode.dev installation.
- [ ] Package and publish only after maintainer approval.
- [ ] Prepare a short demo and community announcement with transparent development credits; obtain maintainer approval before posting.

A cookbook-inspired theme is optional and does not block language support.
