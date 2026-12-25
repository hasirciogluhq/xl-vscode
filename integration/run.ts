// Installs the packaged .vsix (`bun run package`) into a clean VS Code, as a user does, and runs suite.ts in it. Needs `xl` on PATH
// and a toolchain (`xl lc install`, or $XLC and $XLANG_STD); xl-lsp is downloaded by the extension, which is part of the test. It runs in Node:
// under Bun the download of VS Code now and then ends early (EPIPE).

import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { runTests, runVSCodeCommand } from "@vscode/test-electron";
import { name, version } from "../package.json";

const root = process.cwd();
const vsix = path.join(root, `${name}-${version}.vsix`);
if (!fs.existsSync(vsix)) {
  throw new Error(`${vsix} is missing; run \`bun run package\` first`);
}
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "xl-vscode-"));
const workspace = path.join(temp, "workspace");
fs.mkdirSync(workspace);
fs.writeFileSync(path.join(workspace, "main.xl"), "@entry fn main( ) -> i32 {\n  return y\n}\n");
const profile = [`--user-data-dir=${path.join(temp, "user")}`, `--extensions-dir=${path.join(temp, "extensions")}`];

// VS Code runs tests only for an extension under development: this empty one stands in, so the xlang extension is the installed one.
const host = path.join(temp, "host");
fs.mkdirSync(host);
fs.writeFileSync(
  path.join(host, "package.json"),
  JSON.stringify({ name: "test-host", publisher: "hasircioglu", version: "0.0.0", engines: { vscode: "*" } }),
);

try {
  const suite = path.join(temp, "suite.js");
  execFileSync("bun", ["build", "integration/suite.ts", "--target=node", "--format=cjs", "--external=vscode", `--outfile=${suite}`]);
  const installed = await runVSCodeCommand(["--install-extension", vsix, ...profile]);
  console.log(installed.stdout.trim());
  process.exitCode = await runTests({
    extensionDevelopmentPath: host,
    extensionTestsPath: suite,
    launchArgs: [workspace, "--disable-workspace-trust", ...profile],
  });
} finally {
  // VS Code's helper processes may still write into the profile after it has exited; a leftover temporary folder is no failure.
  try {
    fs.rmSync(temp, { recursive: true, force: true });
  } catch (error) {
    console.warn(`could not remove ${temp}: ${String(error)}`);
  }
}
