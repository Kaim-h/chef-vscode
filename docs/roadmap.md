# Roadmap

This is a proposed sequence, not a release schedule. Each milestone should be reviewed and tested before release. The numbered alpha milestones below are internal development stages, not published extension versions.

## Current milestone and development pause (2026-12-05)

- [x] Publish public beta 0.1.0 and compatibility fix 0.1.1 (PRs #15–18).
- [x] Complete README visual showcase ([PR #22](https://github.com/thebentnib/chef-vscode/pull/22)).
- [x] Complete general-purpose chromatic refinement ([PR #20](https://github.com/thebentnib/chef-vscode/pull/20)); maintainer accepted the visual treatment and merged the PR.
- [ ] Prepare, validate and separately authorize publication of regular-channel 0.2.0.
- Active feature development is paused after the release milestone. No schedule is promised; feedback may guide future development.
- Deferred: optional greater natural-language support ([issue #21](https://github.com/thebentnib/chef-vscode/issues/21)), including optional articles, coordinated instructions with explicit verbs, coordinated ingredient lists, flexible culinary loop terminology and contextual references. This is an optional extension to standard Chef, not implemented or promised.

## Completed alpha milestones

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
- [x] Verify standalone vscode.dev installation separately (completed after publication; 0.1.1 smoke-tested).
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
- [x] Retest filled active-line and occurrence backgrounds in PR #13: all seven interaction scenarios passed at efb6388; CI #204 passed and PR #12 merged at 6381bfa.

## 0.6 — Expanded theme families (PR #13)

- [x] Maintainer approved three families, each with three intensity levels and dark/light variants (18 presets).
- [x] Retain Sorbet and Neon/Pastel syntax palettes; soften Bloom, retire Prismatic and Orchard as standalone pairs.
- [x] Implement approved literary and classic background directions, tune syntax colors for contrast, register all eighteen presets and update regression tests.
- [x] Verify CI #206 and #210 (all three jobs each); installed Codespaces acceptance at efb6388: 26 passed, 5 failed, none skipped. All dark themes, four light themes, interaction and lifecycle scenarios passed.
- [x] Increase syntax chroma and adjacent role separation in Bloom Light, Mulberry Light, Parchment Light, Classic Soft Light and Classic Light; preserve backgrounds and accepted interaction colors.
- [x] Temper Blossom (formerly Bloom Light) and Ivory (formerly Classic Light) after maintainer feedback; corrective CI #213 passed all three jobs at 8743d59.
- [x] Assign distinct single-word names to all eighteen themes while preserving internal pair IDs, colors and modes; keep intensity classifications internal.
- [x] Verify final naming CI #217, all three jobs passed; maintainer waived the five-theme visual retest. PR #13 merged at 97ec8c2. Desktop preview artifacts not independently inspected.
- [x] Verify native theme picker, persistence and cancellation (manual acceptance at efb6388); no automatic theme switching is implemented.

## 0.7 — Debugging (PR #14)

- [x] Document native inline DAP architecture and checkpoints; CI #219 passed all three jobs at 6b925c3. See [Debugger design](debugger-design.md).
- [x] Verify frame observation and source mapping (CI #224 at 9a9617b).
- [x] Verify cooperative stepping, breakpoints, pause, input cancellation and exception handling (CI #229 at 151e8cd).
- [x] Verify read-only stack, ingredient and utensil presentation (CI #231 at 6b48ac1).
- [x] Verify adapter build, strict types and existing desktop/web regression suite (CI #236 at dcb3f5c).
- [x] Verify native debug protocol suite in development and installed desktop and web hosts; CI #244 passed at 4ac0e22. Maintainer merged PR #14 at d4b90e7; post-merge CI #245 passed all three jobs.
- Manual Codespaces debugger acceptance deferred by maintainer to browser-accessible beta; not an alpha merge gate and not recorded as passed.
- [ ] Investigate and optimize web CI setup and harness shutdown without reducing browser coverage; see [CI performance](ci-performance.md).

## Browser-accessible beta (PR #15 and subsequent releases)

See [Beta readiness](beta-readiness.md) for the checkpoint plan and evidence.

Prioritize existing editing, execution, debugger and bundled themes. No new literary tools or theme editor are required for beta.

- [x] Review CI performance investigation and test a targeted headless-only download; no overall speedup established, further optimization deferred with full coverage retained.
- [x] Complete bounded beta readiness review, licensing checks, installation documentation and distribution-route verification. Public beta published; separate approval remains required for each publication.
- [ ] Collect optional feature preferences through GitHub Discussions or equivalent feedback; no poll posted yet.

- [x] Establish and verify standalone vscode.dev installation via the published Marketplace pre-release.
- [x] Partial standalone browser debugger smoke test on 0.1.1: breakpoints, stepping, auxiliary entry, ingredient and bowl inspection, and call stack.
- [ ] Complete manual debugger acceptance, including step out, input, termination and ordinary execution recovery. Record results and address defects when testing resumes; this remains unverified and is not represented as passed.

## Regular-channel 0.2.0 release checkpoint

- [ ] Review exact release candidate CI, package identity, checksum, source and license notices, and installation instructions.
- [x] Clarify the historical icon provenance caveat: the chef's hat was replaced in PR #17 by the redesigned mixing bowl and spoon; the maintainer confirms the reference-related concern was addressed. See [beta readiness](beta-readiness.md). No independent legal certification claimed.
- [ ] Explicit maintainer approval of the release candidate and remaining limitations before publication.
- [ ] Merge release preparation and verify the exact main-branch package before manual Marketplace upload.
- [ ] After publication, verify production installation and smoke behavior where available.
- Deferred, not passed: complete interpreter conformance, full manual debugger acceptance, native Windows/macOS integration, independent Restricted Mode verification, large-document benchmarks and broader theme accessibility review.
- All eighteen themes remain bundled; separate theme packs, further palette tuning, optional tooling and community promotion are not prerequisites. No announcement or publication without separate approval.

## Post-beta candidates — Literary tooling (deferred)

- [ ] Provide optional literary assistance bundled with Chef, disabled by default; creative ingredient and culinary vocabulary suggestions opt-in. No aesthetic diagnostics or changes to validity/execution from literary preferences.
- [ ] Proposed independent core tools: recipe call hierarchy, Unicode character previews, regional spelling recognition. Custom verb/participle definitions explicitly configured; preserve consistent parser/runtime semantics. Formatting only on explicit command, behavior-preserving. Final settings, scope and priority to be reviewed after beta feedback.

## Shelved proposal — Chef Theme Studio

Not scheduled. Reconsider only if beta feedback demonstrates substantial demand; do not treat the following ideas as commitments. The existing themes remain bundled for beta.

- [ ] Evaluate a Chef-specific family-grouped theme picker using supported Quick Pick separators; leave native VS Code picker unchanged. Live preview, cancellation and persistence require verification. No public intensity ranking.
- [ ] Provide an accessible visual palette editor starting from any shipped preset, with per-role color and font-style controls for Chef syntax and supported editor interaction colors.
- [ ] Provide a live recipe preview, contrast feedback, reset and explicit apply/cancel behavior.
- [ ] Preserve existing user settings and unrelated customizations; scope overrides appropriately, synchronize TextMate and semantic colors, and test reversible edits.
- [ ] Support validated palette import/export; investigate portable named custom palettes without modifying installed extension files.
- [ ] Verify desktop and browser/Codespaces operation, keyboard accessibility and settings lifecycle; avoid runtime dependencies unless explicitly approved.
- [ ] Keep a general-purpose VS Code theme editor outside the initial Chef-specific scope.

Additional themes and optional tooling do not block beta or stable release.
