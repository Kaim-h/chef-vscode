# Development transparency

## Extent of AI involvement

Chef for VS Code is human-directed and substantially AI-developed. Most of the initial implementation is generated using AI, which also contributes to architectural proposals, tests, documentation and review. This is a qualitative description, not a measured percentage of lines of code.

## Human responsibility

The maintainer establishes the project's objectives, evaluates design choices, directs development and decides which changes to accept. AI assistance does not constitute independent human review. Maintainer review focuses on intended behavior, architecture, trade-offs and verification evidence; it does not imply that every line has been independently written or audited by a person.

## Contributions and provenance

AI-generated contributions are welcome under the same standards as other contributions. Disclose substantial AI involvement in the pull request, describe what it affected, and take responsibility for the submitted change. No model inventory or prompt transcript is required. Identify incorporated third-party material and its license; generated output is not evidence of original authorship or license compatibility.

## Verification

Pull requests should distinguish checks actually executed from proposed checks, and report failures, skipped checks and limitations. Structural tests, editor integration tests and native interpreter conformance are different forms of evidence. Neither AI review nor passing tests alone establishes correctness.

The project is maintained on a best-effort basis, initially for personal use. Contributions that improve maintainability are welcome; no support or release schedule is guaranteed.

See [Contributing](../CONTRIBUTING.md) and [Architecture](architecture.md).
