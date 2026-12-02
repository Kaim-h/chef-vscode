# Native debugger design (PR #14)

Status: 14.1–14.3 verified (CI #219, #224 and #229); 14.4 inspection implemented, CI pending. No VS Code debugger registered yet.

## Evidence and constraints

Reviewed the merged PR #13 baseline 97ec8c2: runtime/compile.ts, runtime/engine.ts, runtime/driver.ts, providers/execution.ts, extension.ts and package.json. The existing compiler yields unique resolved instructions with UTF-16 source ranges and loop partner indexes. ChefRuntime.step executes an instruction or implicit recipe completion; it may suspend at Take without consuming a step. Explicit frame stack, per-frame ingredients and utensil maps already exist. Parent IP advances before entering an auxiliary frame. The original snapshot copies only the active frame; 14.2 adds detached top-first frameSnapshots and lightweight location methods. Driver yields after bounded batches and handles input asynchronously. Run command already snapshots unsaved source and gates execution on trust.

Use VS Code's supported DebugAdapterInlineImplementation and DebugAdapterDescriptorFactory, with a small host-neutral DAP request/event controller and thin VS Code transport. No child processes, sockets, Node-only APIs, external interpreter or runtime dependencies. Verify compatibility against pinned VS Code 1.90.2 and both desktop and web tests; current API documentation alone is not evidence of host compatibility.

References: https://code.visualstudio.com/api/extension-guides/debugger-extension ; https://code.visualstudio.com/api/references/vscode-api ; https://microsoft.github.io/debug-adapter-protocol/overview ; https://microsoft.github.io/debug-adapter-protocol/specification .

## Runtime observation and source mapping

- Add detached per-frame observations on demand, top-first, with recipe index, instruction index, source range, depth and scoped values. Keep status lightweight. Never copy full utensil state in the running loop.
- Preserve call-site range separately from parent's advanced IP for suspended caller stack frames. Add explicit Serves range from compiler metadata where available; implicit completion without Serves uses a deterministic recipe-end location, not an invented instruction.
- Use a single immutable source snapshot for compilation and coordinates; UTF-16 offsets map to DAP line/column conventions including CRLF and multiline sentences. Use sourceReference-backed snapshot content when source differs from the live document; never silently map offsets onto edited text. Test URI handling in web/Codespaces, including untitled sources.
- Keep the interpreter's execution semantics, input suspension, budgets, randomness and output intact. No debugger mutation of engine state. Distinguish terminal error from normal completion; exception snapshots are inspection-only and may contain partial effects.
- Bound observation and variable presentation using existing runtime limits and source cap; lazy variable expansion, paginated utensil cells where supported, decimal bigint strings, no JSON bigint values. Show uninitialized ingredient explicitly, measure separately, top-first utensil view with documented ordering, sparse ordinal keys sorted numerically.

## Control model

One logical thread per session. Explicit configuring, running, paused, waiting-input, terminal and disposed states. Start only after launch and configuration handshake; stopOnEntry optional. One run/debug ownership lease shared with normal execution, released on every failure/cancel/dispose path. Workspace trust enforced at entry, no automatic execution. Launch active Chef snapshot, no arbitrary executable or shell. Reject attach, unsupported launch fields and unsupported capabilities honestly.

Breakpoints: replace set for the source; resolve only executable sentence locations, line-only requests choose first eligible instruction beginning or spanning that line (deterministic tie order); column requests disambiguate multiple sentences. Return actual location and verification, reject nonexecutable locations rather than silently jumping to another recipe. No conditional/hit-count/logpoint capability initially. Preserve a one-visit breakpoint suppression on resume, not permanent location suppression, so revisiting a loop can break again.

Stepping: stop before next executable instruction or completion boundary. Step into executes one transition including entering auxiliary; next/step over stops when depth returns to starting depth or shallower, but breakpoints and errors interrupt it; step out runs to shallower frame, or completion for main. Empty auxiliary recipe and Refrigerate covered. Input suspension does not count as completed transition. Pause checked between steps/batches, pending input cancellable on termination; Pause while awaiting input is rejected; the visible prompt stays active, and termination cancels it. Continue and steps yield bounded batches; no polling while stopped. Flush output incrementally, including terminal errors; no duplicate output. Stop/disconnect cancels prompts and execution, emits terminal event once, clears references. Restart can be a fresh launch; do not advertise restart request unless implemented.

## Protocol and UI

Implement initialize, launch, configurationDone, setBreakpoints, threads, stackTrace, scopes, variables, continue, next, stepIn, stepOut, pause, disconnect/terminate and source as needed. Advertise only implemented capabilities; respond once per request, emit initialized after initialize response, stopped/continued/output/terminated in coherent order. Invalidate frame and variable handles on resume; stale/unknown IDs fail safely. No evaluate, setVariable, reverse execution, conditional breakpoints, remote attach or arbitrary expressions initially. Exception stop policy to be tested (terminal error remains inspectable until disconnect/continue). F5 / Chef: Debug Recipe with native Run and Debug UI, current unsaved document and trusted workspace. Do not alter existing Run Recipe workflow.

## Checkpoints

1. Verified: architecture review, CI #219 at 6b925c3.
2. Verified: frame observation, source mapping and breakpoint resolver, CI #224 at 9a9617b. Fixed strip-only syntax and an incorrect test column after #222/#223 failures.
3. Verified: CI #229 at 151e8cd (corrected nested breakpoint fixture after #227). Host-neutral DebugController with cooperative stepping, one-visit breakpoint suppression, incremental output, input cancellation and terminal exception inspection. Host must settle the pending input promise on cancellation. Resume from exception terminates; Pause while waiting for input is unsupported. No protocol adapter yet.
4. Implemented, verification pending: DebugInspection captures one detached snapshot per stop; exposes top-first stack trace, Ingredients, Mixing bowls and Baking dishes, decimal values and measure types, explicit undefined ingredients, sparse ordinal sorting and top-first cells. Monotonic handles are invalidated on continue/termination; expanded collections reuse handles within a stop. Pages are bounded to 1000 items (adapter must support paging and request remaining pages). Adapter must wire capture/clear to controller events. Regression tests cover scope, ordering, serialization, paging and stale handles.
5. Inline adapter, manifest and shared execution lease, native launch integration.
6. Desktop/web protocol integration, packaged VSIX, Codespaces manual acceptance; keep PR #12 Restricted Mode verification outstanding until actually exercised.

Test recursion, same-line sentences, multiline/CRLF, nested loops, empty methods, implicit completion, Refrigerate, auxiliary call-site ranges, skipped loops, repeated breakpoint visits, Take suspension, cancellation during input, exception partial effects, stale handles, unsaved edits, source mismatch, resource limits and normal execution regression. Each checkpoint needs exact-head CI verification before advancing. No merge or publication without maintainer approval.
