# Contributing to xl-vscode

The extension is licensed under the [Apache License 2.0](LICENSE). Unless you state otherwise, any contribution you submit is licensed under the same terms (Apache-2.0 §5).

## Rules

- The compiler (`xlc`) is the authority; the extension's parser only feeds IntelliSense. Keep `project.ts`, `toml.ts` and `parser.ts` free of `vscode` imports so `bun test` covers them.
- A new keyword, builtin, attribute, role, diagnostic code or compiler flag means updating the grammar, `builtins.ts`, `diagnosticCodes.ts`, snippets and the README in the same change.
- The titles of the compiler's diagnostic codes are generated: `bun run scripts/diagnostic-codes.ts <xlc checkout>`.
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

## Publishing

`publish.yml` runs for every release: it attaches the `.vsix` to the GitHub release and publishes it to the VS Code Marketplace, and to
Open VSX once that is set up. Publishing a tag again is *Actions → publish → Run workflow*.

**VS Code Marketplace**: the publisher is [`hasircioglu`](https://marketplace.visualstudio.com/manage/publishers/hasircioglu), the
`publisher` of `package.json`; the extension is `hasircioglu.xl-vscode`, because the name `xlang` is taken there. It trusts `publish.yml` of this repository
([trusted publishing](https://code.visualstudio.com/api/working-with-extensions/publishing-extension)), so there is no token; renaming the
workflow or the repository needs a new policy there.

**Open VSX** (Cursor, VSCodium, Windsurf and others)

1. Create an account at <https://accounts.eclipse.org> with your GitHub user name in its profile, sign in at <https://open-vsx.org> with
   GitHub, connect the Eclipse account in the profile there and sign the Publisher Agreement.
2. Generate a token under *Access Tokens* and create the namespace: `npx ovsx create-namespace hasircioglu -p <token>` (the `publisher` of
   `package.json`).
3. In this repository, add the token as the Actions secret `OVSX_PAT` and the variable `PUBLISH_OPEN_VSX` = `true`. After the first
   version, a trusted publisher (*Settings → Trusted Publishers* on open-vsx.org, workflow `publish.yml`) can replace the secret.

## Security and conduct

Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md). Participation is governed by the [Code of Conduct](CODE_OF_CONDUCT.md).
