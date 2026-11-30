# Chef for Visual Studio Code

Language support for Chef, the culinary esoteric programming language designed by David Morgan-Mar in 2002.

## Project status

Early development. The initial extension registers the `.chef` file type and provides a small collection of recipe and instruction snippets. Initial TextMate syntax highlighting is included; diagnostics, execution and debugging are planned. Highlighting is lexical and does not validate recipes; this is not yet a released extension or a Chef interpreter.

## Development transparency

This project is human-directed and substantially AI-developed. Most of its initial implementation is generated using AI, which also contributes to architectural proposals, testing, documentation and code review.

The maintainer establishes objectives, evaluates design decisions, directs development and determines which changes are accepted. AI-generated contributions are subject to the same quality, licensing and verification requirements as human-written contributions.

See [Development transparency](docs/development-transparency.md) for the scope of AI involvement and review limitations.

## Development

Open this repository in VS Code, then press F5 to launch the Extension Development Host using the supplied launch configuration. Open `examples/sweetened-butter.chef` in the new window and check that the language mode is Chef. Test snippets by typing `chef-recipe`, `chef-put` or `chef-pour` and invoking completion.

The initial extension is declarative and has no npm dependencies. Run `npm test` with Node.js 22 or later to check its manifest and snippet files. CI additionally runs an isolated VS Code 1.90.2 editor smoke test on Linux and packages a VSIX using Microsoft's external `@vscode/vsce` tool. CI also runs tokenization checks using external vscode-textmate and vscode-oniguruma test tools. These tools are not shipped with the extension. See the pull request checks for actual results; no interpreter conformance is implied.

## References

- [Chef language specification](https://www.dangermouse.net/esoteric/chef.html)
- [Chef on Esolang](https://esolangs.org/wiki/Chef)
- [Architecture](docs/architecture.md)
- [Roadmap](docs/roadmap.md)
- [Contributing](CONTRIBUTING.md)

Chef is credited to David Morgan-Mar. This independent project is not affiliated with the language's creator or Chef Infra.

## License

GNU General Public License v3.0 (GPL-3.0-only). See [LICENSE](LICENSE).
