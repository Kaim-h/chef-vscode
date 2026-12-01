# Native execution design

The maintainer selected a native TypeScript interpreter as the primary execution architecture for PR #12. Original Chef specification (David Morgan-Mar, https://www.dangermouse.net/esoteric/chef.html) is the baseline, not behavior of a particular existing interpreter. Original implementation is GPL-3.0-only; no new runtime dependencies or third-party interpreter code.

## Layers

- Parser and semantic analysis: tolerant editor-facing source model.
- Runtime compiler: strict executable lowering, source ranges, resolved operands and jump addresses.
- Runtime engine (planned): isolated recipe frames, sparse numbered utensil stacks, explicit value/designation copies, bounded execution and injectable I/O/randomness.
- Editor adapter (planned): explicit run/cancel, source snapshot, input/output and error presentation.
- Debug adapter (future PR): controlled stepping and inspection of runtime state.

## Initial execution profile

The compiler accepts integer literals as BigInt and positive safe-integer utensil ordinals. Source is capped at 262144 UTF-16 code units. It requires a unique exhaustive structurally balanced interpretation and uniquely resolved operands. Unknown loop morphology is unsupported in this initial execution profile, not declared invalid Chef. No heuristic editor recovery is executed. Undefined ingredients are represented separately from zero.

The original specification leaves details of numeric division, numeric printing separators, ambiguous measures, mixed explicit/implicit utensil numbering and out-of-range Unicode values open to interpretation or implementation differences. Runtime policies for these must be documented and tested before claiming compatibility. BigInt representation is a design choice, not proof that the language mandates integers. No external interpreter comparisons have been executed yet.

## Runtime obligations

Implement value copies (not aliases), stack order, all built-in operations, condition rechecks and independent loop decrement, innermost early exit, auxiliary isolation and first-bowl return, recipe-local termination and dish output. Undefined reads and empty required stack operands must fail with source-linked errors. Bound instruction count, recursion depth, stack growth, numeric size, input/output and expensive work; yield cooperatively and support cancellation. Do not execute automatically on document edits or opening a workspace.

## Acceptance

Verify pure compiler and runtime fixtures, strict TypeScript, Linux desktop and Chromium web providers, installed VSIX, and combined maintainer Codespaces acceptance. Carry forward PR #11 occurrence retest: full multiword ingredient ranges, scope isolation, auxiliary titles and exact loop pairs. Correct showcase instruction to Add cinnamon (pinches is a measure). PR #11 CI #176 passed all jobs; manual 22/22 acceptance predates occurrence provider; targeted manual retest deferred by maintainer.

No claim of a working interpreter until runtime and integration are implemented and verified.
