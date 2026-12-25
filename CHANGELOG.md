# Changelog

All notable changes to this extension are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project adheres to [Semantic Versioning](https://semver.org).

## [2.0.4](https://github.com/hasirciogluhq/xl-vscode/compare/v2.0.3...v2.0.4) (2026-12-25)


### Fixed

* a display name the Marketplace accepts ([bae38a7](https://github.com/hasirciogluhq/xl-vscode/commit/bae38a72fb2ea66c3b4a76a9fb85ce3101f0811b))

## [2.0.3](https://github.com/hasirciogluhq/xl-vscode/compare/v2.0.2...v2.0.3) (2026-12-25)


### Fixed

* name the extension hasircioglu.xl-vscode ([f4cc029](https://github.com/hasirciogluhq/xl-vscode/commit/f4cc029adf039024737e44f3fad60a87cd1b5b40))

## [2.0.2](https://github.com/hasirciogluhq/xl-vscode/compare/v2.0.1...v2.0.2) (2026-12-25)


### Fixed

* publish as hasircioglu.xlang ([472e872](https://github.com/hasirciogluhq/xl-vscode/commit/472e8723696b065999d4b5e40da8f27310fc53c1))

## [2.0.1](https://github.com/hasirciogluhq/xl-vscode/compare/v2.0.0...v2.0.1) (2026-12-25)


### Fixed

* Run Test runs only the test it stands above ([1e2966d](https://github.com/hasirciogluhq/xl-vscode/commit/1e2966d3e5a1007005b275e65c953973ee811bec))

## [2.0.0](https://github.com/hasirciogluhq/xl-vscode/compare/v1.0.0...v2.0.0) (2026-12-25)


### Added

* diagnostics and formatting from the xl-lsp language server ([c60b577](https://github.com/hasirciogluhq/xl-vscode/commit/c60b5772a1bbdd225861c7be960c867d8206c902))
* run the entry and each inline test from the editor ([42ca7e2](https://github.com/hasirciogluhq/xl-vscode/commit/42ca7e2dd6f8597409fc8a21ae7005f5383d4a7e))
* the language of xlc 1.0.0-rc.19 ([463233a](https://github.com/hasirciogluhq/xl-vscode/commit/463233a251a300b1d7e98df800959b055b41e173))


### Tests

* the integration test installs the packaged .vsix into a clean VS Code ([#4](https://github.com/hasirciogluhq/xl-vscode/issues/4)) ([395ba0d](https://github.com/hasirciogluhq/xl-vscode/commit/395ba0d2cd1336e64db254bdaa88a5c3b5e5f557))

## [Since 1.0.0]

Made before release-please wrote this file; they ship in the first release after 1.0.0.

### Added
- The build environment comes from `xl env --json <file>`: compiler, stdlib, package roots and `[build] flags`, with a built-in fallback that reads `toolchain.toml`, `xlang.toml`, `xlang.lock` and `xlang.local.toml` the same way. New setting `xlang.useXlEnv`.
- `xlang.local.toml` (`[toolchain]`, `[modules]`, `[build] flags`) and `$XLANG_HOME/toolchain.toml` are watched.
- Commands *Package Add*, *Toolchain Install* and *Toolchain Update* (`xl pkg add`, `xl lc install|update`).
- Highlighting of closures (`|x|`, `move |x|`), the `?` operator, operator functions (`fn +`, `fn []=`, `fn ()`) and inherent `impl<T> Type<T>` blocks; snippets `impltype`, `fnop`, `closure`, `move`.
- Diagnostic titles for E0761–E0777, W0770, W0771 and the `xl` codes E0790–E0793.

### Changed
- Package commands run `xl pkg <command>`.
- `-DfeatureDefaultAllocator=true` is always passed with the stdlib.

### Removed
- The `xlang.features` setting and `[std]` of `xlang.toml`.
- Octal literal highlighting (the language has none).

## [1.0.0]

### Added
- Syntax highlighting, snippets, completion, hover and go-to-definition for xlang (`.xl`, `*.test.xl`).
- Package-aware module resolution from `xlang.toml`, `xlang.lock` and `.xlang/cache`.
- Diagnostics from `xlc`, formatter, and run / build / test / layout / IR / package commands.
