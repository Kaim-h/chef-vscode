# Interpreter compatibility probes

Baseline: David Morgan-Mar's original Chef specification (https://www.dangermouse.net/esoteric/chef.html). Native behavior follows that specification where determinate, with explicit initial-profile choices documented in [execution design](execution-design.md).

Independent comparison: Wesley Janssen, Joost Rijneveld and Mathijs Vos, Chef-Interpreter, revision [cecbe47b3a8d9f17479454fb34f74230551236f0](https://github.com/joostrijneveld/Chef-Interpreter/commit/cecbe47b3a8d9f17479454fb34f74230551236f0). Upstream README declares CC0 1.0. No upstream interpreter source is copied into this repository or distributed with the VSIX. The existing CI test job checks out the pinned public revision with credentials not persisted, compiles eight reviewed Java source files into the runner temporary directory, and runs only original finite fixtures with subprocess timeouts. The Java toolchain is test-only, not an extension dependency.

## Probe matrix

The following are expected outcomes from source inspection, not observed external executions as of the initial comparison commit. Fresh CI must verify them. Quotes below denote exact output; newline shown as backslash-n.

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

- `examples/midnight-at-the-patisserie.chef`: expected `Hi!1 1 1 1 `. Two recipes, nested irregular loops, Set aside, repeated multiword names in separate scopes, numbered utensils, comments and metadata. Intentionally a shorter deterministic executable revision of the earlier visual showcase, not a real culinary recipe.
- `examples/refrigerator-sorbet.chef`: input 20 produces `41 `, -3 produces `-5 `, 0 produces `1 `. These cases run through the cooperative driver in native tests.

Manual Codespaces acceptance, native input prompts, Restricted Mode and PR #11 occurrence rendering remain outstanding.
