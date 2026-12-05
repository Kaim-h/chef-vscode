# General-purpose theme fixtures

Original, fictional kitchen software examples for visual review and TextMate regression tests. No services, credentials, private references or real deployment targets are included. The extension package excludes `tests/**`.

| File | Coverage | Local execution |
| --- | --- | --- |
| `inventory.cpp` | C++20 concepts, templates, RAII, pointers, references, lambdas, access control, exceptions | `g++ -std=c++20 -Wall -Wextra -Werror -pedantic inventory.cpp -o /tmp/chef-inventory && /tmp/chef-inventory` |
| `ordering.cs` | C# 12 records, interfaces, async/await, nullable-related APIs, properties, generics, cancellation, interpolation | Compile as a .NET 8 console project; not yet compiler-verified |
| `Kitchen.java` | Java 17 records, interfaces, generics, annotations, lambdas, method references, exceptions | `javac -d /tmp/chef-java Kitchen.java && java -cp /tmp/chef-java Kitchen` |
| `deployment.yaml` | Nested mappings, sequences, quoted keys, anchors, merges, tags, block scalars, flow collections | Parse with PyYAML safe_load; illustrative app configuration only |
| `restaurant.sql` | SQLite schema, constraints, joins, CTEs, aggregation, transactions, window functions | Run on a fresh disposable SQLite 3.35+ database |

## Automated coverage

The existing real-grammar harness remains the entry point. With the priority helper integrated, it loads each priority built-in grammar explicitly, asserts focused foreground roles by source position, and tokenizes the full fixtures across all eighteen palettes. The report counts non-whitespace characters by resolved color; this is descriptive, not a visual quality score. Any first-run scope mismatch requires inspection before changing rules or expectations. TextMate tests do not simulate semantic providers.

## Visual review

Compare published 0.1.1 against the PR candidate in separate clean profiles, using the same VS Code version, font, size, zoom, editor width, visible line range, and editor settings. Disable semantic highlighting first, then enable it with the applicable provider active and record provider/version/status. Inspect scopes via Developer: Inspect Editor Tokens and Scopes. Review Bloom/Blossom, Mulberry/Vellum, Obsidian/Alabaster first, then the other twelve themes. Compare declarations, calls, control flow, types, literals, comments, nesting, and quoted keys. Record line ranges and exact candidate commit. Do not interpret more colors as intrinsically better. Do not include personal source code in screenshots.

## Pinned YAML grammar limitation

VS Code 1.90.2's built-in YAML TextMate grammar distinguishes plain mapping keys with `entity.name.tag.yaml` but exposes implicit double-quoted keys as `string.quoted.double.yaml`, the same scope as ordinary double-quoted values. The focused fixture therefore requires the ingredient role for recognized plain keys and the dry/string role for both quoted keys and quoted values. Numeric values retain the number role. Do not globally recolor YAML strings to simulate key recognition. Revisit this limitation if the pinned grammar changes; semantic providers are outside this TextMate test.

## General-purpose screenshot matrix

The representative Python inventory sample (Python 3.10+) joins C++, C#, Java, YAML and SQL. It demonstrates dataclasses, enums, type annotations, comprehensions, exceptions, formatted strings, decimal arithmetic and atomic reservations. Run `python3 inventory.py` to check the expected inventory and cost. The focused grammar harness also tokenizes this full sample across all palettes.

CI captures Bloom/Blossom, Mulberry/Vellum and Obsidian/Alabaster, plus the built-in VS Code Default Dark+/Light+ controls from the pinned editor. No external theme download is required. All six languages receive two fixed windows (start and midpoint) at the same settings with semantic highlighting disabled: 96 screenshots total. Filenames sort by language and window, and manifest.json records the theme, requested and visible lines, VS Code version, and settings. No Chef screenshots are captured in this matrix; all Chef smoke and grammar assertions remain. Semantic-provider comparisons and published Chef baseline captures are separate follow-up work.

Visual capture runs independently of Chef desktop smoke and installed-package checks, in a clean profile. Theme switches require a fresh configuration read, active theme kind and renderer notification. Each captured image must have a stable, control-matched viewport and the expected dimensions. Failures are collected in logs and the manifest, and any missing or invalid capture fails CI. Incomplete previews are uploaded separately for diagnosis, never as a successful matrix. The helper's snapshot regression tests supplement, not replace, the real editor checks.

## Focused second visual iteration

The next screenshot matrix uses C++, C# and Java only: 48 captures (eight themes, two regions each). Python, SQL, YAML and Chef retain their full automated checks. The same palette values and semantic token settings remain; changes target only TextMate scope selection for qualified C++ names, enum declarations, C# interpolated expressions and Java declaration modifiers. The pinned C++ grammar does not resolve arbitrary enum references semantically. Keep member access distinct rather than imitating the control indiscriminately. Visual capture starts with a maximized-window preference, disables Git discovery and clears notifications immediately before capture; inspect actual images to confirm unobstructed presentation.
