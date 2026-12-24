# Contributing to xl-vscode

The extension is licensed under the [Apache License 2.0](LICENSE). Unless you state otherwise, any contribution you submit is licensed under the same terms (Apache-2.0 §5).

## Rules

- The compiler (`xlc`) is the authority; the extension's parser only feeds IntelliSense. Keep `project.ts`, `toml.ts` and `parser.ts` free of `vscode` imports so `bun test` covers them.
- A new keyword, builtin, attribute, role, diagnostic code or compiler flag means updating the grammar, `builtins.ts`, `diagnosticCodes.ts`, snippets and the README in the same change.
- Do not change `version` in a feature or fix PR. Commits are [Conventional Commits](https://www.conventionalcommits.org/); release-please sets the version ([Semantic Versioning](https://semver.org)) and the `CHANGELOG.md` entry from them.

## Workflow

1. Fork, branch from `main`, keep the change focused.
2. Before opening a pull request:
   ```
   bun install
   bun run typecheck && bun test && bun run compile
   ```
   Press **F5** in VS Code to try the change in an Extension Development Host.
3. Open a pull request against `main` and fill in the template.

## Security and conduct

Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md). Participation is governed by the [Code of Conduct](CODE_OF_CONDUCT.md).
