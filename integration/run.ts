// Starts a real VS Code with the built extension and runs suite.ts in it. Needs `xl` on PATH and a toolchain (`xl lc install`, or
// $XLC and $XLANG_STD); xl-lsp is downloaded by the extension, which is part of the test.

import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { runTests } from "@vscode/test-electron";

const root = path.resolve(import.meta.dir, "..");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "xl-vscode-"));
const workspace = path.join(temp, "workspace");
fs.mkdirSync(workspace);
fs.writeFileSync(path.join(workspace, "main.xl"), "@entry fn main( ) -> i32 {\n  return y\n}\n");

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
  process.exitCode = await runTests({
    extensionDevelopmentPath: root,
    extensionTestsPath: path.join(temp, "suite.js"),
    launchArgs: [workspace, "--disable-extensions", "--disable-workspace-trust", `--user-data-dir=${path.join(temp, "user")}`],
  });
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
