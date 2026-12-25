// Installs the packaged .vsix (`bun run package`) into a clean VS Code, as a user does, and runs suite.ts in it. Needs `xl` on PATH
// and a toolchain (`xl lc install`, or $XLC and $XLANG_STD); xl-lsp is downloaded by the extension, which is part of the test.

import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { inspect } from "node:util";
import { runTests, runVSCodeCommand } from "@vscode/test-electron";
import { name, version } from "../package.json";

const root = path.resolve(import.meta.dir, "..");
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
  JSON.stringify({ name: "test-host", publisher: "xlang", version: "0.0.0", engines: { vscode: "*" } }),
);

// VS Code's exit code is the result. Bun now and then ends with an error without a message right after VS Code has exited (seen in CI
// only, cause unknown): it is shown here in full, and changes the result only when there is none yet.
let result: number | undefined;
process.on("uncaughtException", (error) => {
  console.error(`error in the test runner: ${inspect(error)}`);
  process.exit(result ?? 1);
});

try {
  const built = await Bun.build({
    entrypoints: [path.join(root, "integration", "suite.ts")],
    outdir: temp,
    target: "node",
    format: "cjs",
    external: ["vscode"],
  });
  if (!built.success) {
    throw new Error(built.logs.join("\n"));
  }
  const installed = await runVSCodeCommand(["--install-extension", vsix, ...profile]);
  console.log(installed.stdout.trim());
  result = await runTests({
    extensionDevelopmentPath: host,
    extensionTestsPath: path.join(temp, "suite.js"),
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
process.exit(result);
