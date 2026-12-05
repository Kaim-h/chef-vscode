# 0.2.0 release preparation

The maintainer has chosen a natural stopping point after the theme refinement and requested preparation for the first regular Marketplace release. No publication has occurred in this checkpoint.

## Scope and acceptance

- Keep the existing extension identity, engine range, source, examples, palettes and runtime behavior.
- Retain the pinned packaging tool and all automated tests, including 48 visual captures and real-grammar checks across all eighteen palettes.
- Produce a regular-channel VSIX without the pre-release flag; verify metadata, exact version, source/data/license bytes, web tag and clean desktop installation.
- Record source revision, CI run and SHA-256 in the unpublished release artifact.
- Review the exact candidate and obtain separate merge and publication authorization. Use the tested post-merge artifact, not an earlier beta.
- Manual Marketplace upload via the existing publisher account; no credentials or automatic publication in CI.

## Remaining limitations and rights review

Full interpreter conformance, native Windows/macOS integration, full manual debugger acceptance, independent Restricted Mode verification, large-document benchmarks and broader theme accessibility review remain outstanding. A partial manual smoke test of published 0.1.1 on standalone vscode.dev is recorded in the changelog. The maintainer accepted the current theme treatment for this stage; future adjustments may be driven by feedback.

The bounded beta licensing and package audit is recorded in [beta readiness](beta-readiness.md). The historical icon provenance caveat concerned the retired chef's hat. [PR #17](https://github.com/thebentnib/chef-vscode/pull/17) replaced it with a redesigned mixing bowl and spoon, updating both the editable matrix and exported PNG. The maintainer confirms the redesign was intended to eliminate the reference-related licensing concern. The historical hat caveat is therefore not a pending release checkpoint for the current emblem. Existing source, notices and artwork remain unchanged; no independent legal clearance is claimed.

Feature development is paused after this milestone. The README and roadmap preserve known limitations, transparency and feedback invitations without promising future delivery.
