# Contributing

Changes should be proposed through focused pull requests. Explain the problem, the intended behavior, and how the change was tested. Keep the default branch releasable and avoid unrelated modifications.

## Merge authorization

Automated and AI-assisted development must never merge a pull request or enable automatic merging without an explicit instruction from the maintainer to merge that particular pull request. Approval of design, implementation, tests, or readiness is not merge authorization. The maintainer may instead merge manually.

## Development

The initial scaffold uses Node.js 22+ for automated checks and VS Code for interactive testing. Run `npm test` before submitting changes. CI also runs strict no-emit TypeScript checking using the pinned compiler (locally, `npx --yes --package=typescript@5.8.3 tsc --project tsconfig.json`). Press F5 in VS Code to test the extension in a separate Extension Development Host.

## AI-assisted contributions

Substantially AI-generated contributions are welcome. Disclose their scope in the pull request and take responsibility for the change. Contributors should be able to explain its behavior, design and verification. Apply the same quality and licensing standards regardless of how code was produced. See [Development transparency](docs/development-transparency.md).

## Review checklist

- Explain the objective and acceptance criteria.
- Report checks actually run, results, and checks not run.
- Identify relevant specification references and third-party provenance.
- Keep the change maintainable and focused. Maintainer acceptance is not a claim of line-by-line human audit.

## Language behavior

Link to the relevant specification section; use reproducible interpreter examples as supplementary evidence when changing language semantics. Record which interpreter and version were tested. Include positive and negative fixtures, especially for multiword ingredients, multiple recipes, and method sentences split across lines. Never treat a speculative syntax rule as canonical.

## Licensing

Contributions are submitted under GPL-3.0-only, unless explicitly agreed otherwise by the maintainer. Submit only material you have the rights to contribute. Identify third-party material, its origin and applicable license before incorporation. Do not include credentials, personal information or private assessment work in the public repository.

## Reporting bugs

Include the smallest reproducible recipe, expected and observed behavior, VS Code version, operating system, and interpreter/version if relevant.
