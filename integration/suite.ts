// Runs inside VS Code: the extension starts xl-lsp, which reports a compiler error, clears it after a save, formats and leaves the
// diagnostics to the extension while a setting it does not know is set. The lens of an inline test runs it.

import * as assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import * as vscode from "vscode";

async function until<T>(what: string, probe: () => T | undefined | false, state: () => unknown): Promise<T> {
  const end = Date.now() + 60_000;
  while (Date.now() < end) {
    const value = probe();
    if (value) {
      return value;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`timed out: ${what}; now: ${JSON.stringify(state())}`);
}

export async function run(): Promise<void> {
  const folder = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? "";
  const document = await vscode.workspace.openTextDocument(path.join(folder, "main.xl"));
  await vscode.window.showTextDocument(document);
  const extension = vscode.extensions.getExtension<{ serverStatus: () => string }>("hasircioglu.xl-vscode");
  assert.ok(extension);
  const { serverStatus } = await extension.activate();
  const problems = () => vscode.languages.getDiagnostics(document.uri);

  await until("the server runs", () => /xl-lsp.*\(\d+\.\d+\.\d+/.test(serverStatus()), serverStatus);
  console.log(`server: ${serverStatus()}`);
  assert.ok(!serverStatus().includes("diagnostics by the extension"), serverStatus());

  const [problem] = await until("the undefined name is reported once", () => problems().length === 1 && problems(), problems);
  assert.equal(problem.code, "E0706");
  assert.deepEqual([problem.range.start.line, problem.range.start.character], [1, 9]);

  const format = async () => {
    const edits = await vscode.commands.executeCommand<vscode.TextEdit[]>("vscode.executeFormatDocumentProvider", document.uri, {
      tabSize: 4,
      insertSpaces: true,
    });
    const edit = new vscode.WorkspaceEdit();
    edit.set(document.uri, edits);
    await vscode.workspace.applyEdit(edit);
  };
  await format();
  assert.equal(document.getText(), "@entry fn main() -> i32 {\n    return y\n}\n"); // `main( )`: the built-in formatter keeps the space

  const lenses = await vscode.commands.executeCommand<vscode.CodeLens[]>("vscode.executeCodeLensProvider", document.uri);
  assert.deepEqual(lenses.map((lens) => lens.command?.command), ["xlang.runFile"]);

  const settings = vscode.workspace.getConfiguration("xlang");
  await settings.update("defines", ["x=1"], vscode.ConfigurationTarget.Global);
  await until("the extension reports", () => serverStatus().includes("diagnostics by the extension") && problems().length === 1, problems);
  await settings.update("defines", undefined, vscode.ConfigurationTarget.Global);
  await until("the server reports again", () => !serverStatus().includes("diagnostics by the extension") && problems().length === 1, problems);

  const fix = new vscode.WorkspaceEdit();
  fix.replace(document.uri, new vscode.Range(1, 11, 1, 12), "0");
  await vscode.workspace.applyEdit(fix);
  await document.save();
  await until("the error is cleared", () => problems().length === 0, problems);

  await settings.update("server.enabled", false, vscode.ConfigurationTarget.Global);
  await until("the server stops", () => serverStatus().startsWith("off"), serverStatus);
  const hovers = await vscode.commands.executeCommand<vscode.Hover[]>("vscode.executeHoverProvider", document.uri, new vscode.Position(1, 5));
  assert.equal(hovers.length, 1, "the extension's own hover answers");

  const file = path.join(folder, "inline.xl");
  fs.writeFileSync(file, 'from "std/io" import fsWrite\n\n@test fn writes() { fsWrite("ran.txt", "yes") }\n');
  const inline = await vscode.workspace.openTextDocument(file);
  await vscode.window.showTextDocument(inline);
  const [lens] = await vscode.commands.executeCommand<vscode.CodeLens[]>("vscode.executeCodeLensProvider", inline.uri);
  assert.ok(lens?.command);
  await vscode.commands.executeCommand(lens.command.command, ...(lens.command.arguments ?? []));
  const ran = path.join(folder, "ran.txt");
  await until("the inline test runs", () => fs.existsSync(ran) && fs.readFileSync(ran, "utf8") === "yes", () => fs.readdirSync(folder));
}
