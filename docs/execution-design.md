# Native execution design

Current status (2026-12-04): the native compiler, runtime engine, cooperative driver, editor execution adapter and inline debugger are implemented and released in the public beta. Automated desktop and Chromium integration and manual Codespaces execution have passed. Published 0.1.1 has also been smoke-tested on standalone vscode.dev. See [interpreter compatibility](interpreter-compatibility.md) and [debugger design](debugger-design.md). Full conformance and independent Restricted Mode verification remain outstanding. The original design and chronological checkpoints below are retained for provenance.

The maintainer selected a native TypeScript interpreter as the primary execution architecture for PR #12. Original Chef specification (David Morgan-Mar, https://www.dangermouse.net/esoteric/chef.html) is the baseline, not behavior of a particular existing interpreter. Original implementation is GPL-3.0-only; no new runtime dependencies or third-party interpreter code.

## Layers

- Parser and semantic analysis: tolerant editor-facing source model.
- Runtime compiler: strict executable lowering, source ranges, resolved operands and jump addresses.
- Runtime engine: bounded instruction stepping, auxiliary frames, sparse numbered utensil stacks, value/designation copies, interactive input and injectable randomness.
- Cooperative driver and editor adapter: explicit run/cancel, source snapshot, input/output and error presentation.
- Inline debug adapter: controlled stepping, breakpoints and read-only inspection of runtime state.

## Initial execution profile

The compiler accepts integer literals as BigInt and positive safe-integer utensil ordinals. Source is capped at 262144 UTF-16 code units. It requires a unique exhaustive structurally balanced interpretation and uniquely resolved operands. Unknown loop morphology is unsupported in this initial execution profile, not declared invalid Chef. No heuristic editor recovery is executed. Undefined ingredients are represented separately from zero.

The original specification leaves details of numeric division, numeric printing separators, ambiguous measures, mixed explicit/implicit utensil numbering and out-of-range Unicode values open to interpretation or implementation differences. Runtime policies for these must be documented and tested before claiming compatibility. BigInt representation is a design choice, not proof that the language mandates integers. No external interpreter comparisons have been executed yet.

## Runtime obligations

Implement value copies (not aliases), stack order, all built-in operations, condition rechecks and independent loop decrement, innermost early exit, auxiliary isolation and first-bowl return, recipe-local termination and dish output. Undefined reads and empty required stack operands must fail with source-linked errors. Bound instruction count, recursion depth, stack growth, numeric size, input/output and expensive work; yield cooperatively and support cancellation. Do not execute automatically on document edits or opening a workspace.

## Acceptance

Verify pure compiler and runtime fixtures, strict TypeScript, Linux desktop and Chromium web providers, installed VSIX, and combined maintainer Codespaces acceptance. Carry forward PR #11 occurrence retest: full multiword ingredient ranges, scope isolation, auxiliary titles and exact loop pairs. Correct showcase instruction to Add cinnamon (pinches is a measure). PR #11 CI #176 passed all jobs; manual 22/22 acceptance predates occurrence provider; targeted manual retest deferred by maintainer.

No claim of a working interpreter until runtime and integration are implemented and verified.

## Core runtime checkpoint

Provisional profile choices, subject to review and external comparison:
- Signed BigInt arithmetic, division truncates toward zero, zero divisor errors. Arithmetic preserves the top cell's measure.
- Put and Pour copy value and designation. Fold transfers both into the target ingredient. Liquefy changes only the addressed designation. Add dry ingredients sums explicitly dry ingredients, excluding ambiguous or unspecified measures; result is dry.
- Numeric output is decimal followed by one space; liquid output is a Unicode scalar value, with invalid scalars rejected. Dishes are drained by ascending ordinal, top first. Refrigerate without hours emits nothing and suppresses normal Serves.
- Omitted utensil ordinal maps to 1, even alongside explicit ordinals. This is a provisional compatibility choice, not an assertion that the original specification permits mixed naming.
- Stir moves the top down the requested number of positions, clamped at the bottom; negative depths are errors. Mix uses Fisher–Yates with injectable randomness.
- Default limits: 100000 steps, 1000000 work units, 10000 live utensil cells, 65536 output UTF-16 units, 4096 bits per stored integer. Source limit remains 262144 units. Sparse dish output avoids iterating missing ordinals. Errors terminate the runtime, with recipe and source range.
- Snapshots are detached copies of the single recipe frame, instruction pointer and output. The step API does not itself schedule execution; cooperative host yielding and cancellation are still required before exposing Run Recipe.
- Take, loop instructions, Set aside and Serve with intentionally fail closed until implemented. Auxiliary frames, recursion and global frame resource accounting are the next checkpoint.

No external comparisons or installed execution UI yet. These policies are initial implementation choices, not demonstrated universal Chef interpreter behavior.

## Control flow checkpoint

Supersedes the single-frame and unsupported-operation limitations above. All compiled method operations now have implementations. Explicit frames share step, work, cell, output, number and input budgets; default maximum frame depth 64, cumulative input 65536 UTF-16 units. Call copies all utensil stacks; return appends child bowl 1 to caller bowl 1 in original order, discarding child-local dishes/ingredients. Loops test opening condition on entry and after closing decrement; Set aside bypasses closing decrement. Take accepts signed decimal integer tokens and preserves designation; supplied finite input closes automatically, otherwise step returns false with awaitingInput set until input is supplied or closed. False step result means completed or suspended; check snapshot.done and snapshot.awaitingInput. Input batches must contain complete tokens. Numeric exhaustion/invalid token are source-linked runtime errors. Step rejects reentrant callbacks. Snapshot reports current frame and depth, not full call stack yet. Host scheduling, cancellation, user-facing run commands and external interpreter comparisons remain pending. New tests cover nested calls, recursive depth limits, input suspension, independent loop decrements and auxiliary output. CI pending.

## Editor execution checkpoint

The host-neutral driver runs at most 128 steps per batch by default, yields through a host macrotask between batches, checks cancellation between instructions and around input, and flushes incremental output even on runtime failure. Individual bounded operations and compilation are synchronous; cancellation is cooperative, not preemptive. The lightweight runtime status API avoids cloning the complete frame during execution. VS Code Run Recipe runs only on explicit invocation in a trusted workspace, with the current document text including unsaved changes. No file writes, subprocesses, network calls or automatic execution. One active run per extension host. Cancel Recipe cancels the token, including an outstanding input prompt. Escape dismisses input and cancels; input validation accepts signed integer tokens separated by whitespace. The Chef Output channel includes status/error messages as well as program output; command result carries exact stdout separately. Source locations refer to the captured document version; if changed/closed, report snapshot offset instead of misleading current line numbers. Restricted Mode editing remains supported. Driver tests and shared provider command checks added; actual interactive input and restricted-workspace behavior require manual or dedicated host verification. External interpreter comparisons and full conformance remain pending.

## Compatibility and showcase checkpoint

CI #189 passed all three jobs at 803875b, including the adapter type correction. The runtime, editor adapter and cooperative driver are implemented. See [Interpreter compatibility probes](interpreter-compatibility.md) for the pinned external source review, original differential fixtures and deterministic examples. Comparison results are pending fresh CI; no external execution was possible in the local environment because GitHub DNS access was unavailable. The pinned Java reference is compiled only in the existing CI test job, never shipped or required by the extension. No runtime behavior changed in this checkpoint.
