# Interpreter compatibility probes

Baseline: David Morgan-Mar's original Chef specification (https://www.dangermouse.net/esoteric/chef.html). Native behavior follows that specification where determinate, with explicit initial-profile choices documented in [execution design](execution-design.md).

Independent comparison: Wesley Janssen, Joost Rijneveld and Mathijs Vos, Chef-Interpreter, revision [cecbe47b3a8d9f17479454fb34f74230551236f0](https://github.com/joostrijneveld/Chef-Interpreter/commit/cecbe47b3a8d9f17479454fb34f74230551236f0). Upstream README declares CC0 1.0. No upstream interpreter source is copied into this repository or distributed with the VSIX. The existing CI test job checks out the pinned public revision with credentials not persisted, compiles eight reviewed Java source files into the runner temporary directory, and runs only original finite fixtures with subprocess timeouts. The Java toolchain is test-only, not an extension dependency.

## Probe matrix

CI #194 (run 46877441958, head e0fb627) passed all three jobs, including the seven native/Java comparisons. The following outcomes were verified in that run. Quotes below denote exact output; newline shown as backslash-n.

| Probe | Native expectation | Java expectation | Reason |
|---|---|---|---|
| Signed division | `-1 ` | `-1 \n` | Both truncate toward zero; Java emits a newline per dish. |
| Dry measures | `5 ` | `16 \n` | Java Ingredient defaults to Dry; native excludes ambiguous and unspecified measures. |
| Pour isolation | `2 ` | `5 \n` | Java Container.combine appends shared mutable components, native copies values. |
| Auxiliary isolation | `5 2 ` | `5 5 \n` | Java Container copy constructor copies the list, not its mutable components. Native isolates caller values. |
| Negative loop condition | `7 ` | `\n` | Java Kitchen checks <= 0; specification checks zero, so native executes negative nonzero conditions. Set aside ensures this probe terminates. |
| Irregular participle | `1 2 ` | Error: loop end not found | Java suffix heuristic cannot match weave/woven; native dictionary can. |
| Integer width | `2147483648 ` | `-2147483648 \n` | Java int arithmetic wraps; native BigInt does not. |

Source inspection: pinned `ChefInterpreter/src/interpreter/Ingredient.java`, `Container.java`, `Component.java`, `Kitchen.java`, `Method.java`, `Recipe.java`, `Chef.java`, `ChefException.java`. These comparisons are not a ranking of interpreter quality or comprehensive conformance certification. Do not reproduce Java-specific aliasing, loop-condition or inflection limitations to achieve superficial compatibility. Numeric width, dry defaults and output separators are explicit profile choices.

## Reproduction

Standard npm test runs the native probes and original showcase recipes. For an independent Java run, clone the public upstream into a temporary directory, check out exactly the revision above, and compile the eight named sources using javac. Set CHEF_JAVA_COMPARISON_CLASSPATH to the absolute compiled classes directory, then run:

```sh
node --experimental-strip-types --test tests/runtime-compatibility.test.cjs
```

The external runner is opt-in outside CI and uses argument arrays, not a shell. It checks exact stdout (normalizing platform CRLF to LF) or expected nonzero status/error text. Do not treat error messages as normal program output. No interpreter executable is required by VS Code. More interpreters, official author examples and broader syntax coverage can be evaluated separately without changing the default profile.

## Showcase acceptance

- `examples/midnight-at-the-patisserie.chef`: four recipes, a nested call, reset inner loop counter, Set aside, same multiword names in separate scopes, measured cinnamon, numbered utensils, Stir, arithmetic, dry sum and metadata. Expected exact output `Hi!\n1 2 2 1 3 3 1 4 4 12 ` (escape denotes newline). The second dish is the reverse of the layered numeric stack; third dish is the dry total. Not a real culinary recipe.
- `examples/refrigerator-sorbet.chef`: computes syrup total 2 × fruit + 1 and signed integer serving size for nonzero guest count, skipping division for zero guests. Input 20 and 2 gives `41 20 \n`; -3 and 2 gives `-5 -2 \n`; 0 and 0 gives `1 `. Separate prompts and batched input both tested. CI #197 subsequently verified these showcase outcomes.

CI #197 and manual Codespaces acceptance at e8cd269 verified execution, including interactive input and cancellation; the deferred PR #11 occurrence retest passed 5/5 scenarios. Independent Restricted Mode verification remains outstanding. See the [roadmap](roadmap.md) for the historical evidence.

- `examples/a-stack-of-pancakes.chef`: constructs four pancake layers and decorates them with syrup using auxiliary recipes and nested loops. The exact ASCII output, including its final newline, is asserted by the runtime example suite; PR #22 [CI](https://github.com/thebentnib/chef-vscode/actions/runs/47460301031) passed. This is native runtime verification, not a cross-interpreter comparison.
