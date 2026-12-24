// The client of the language server xl-lsp (https://github.com/hasirciogluhq/xl-lsp).
//
// The server answers with what the compiler and `xl fmt` say. What it does not announce or cannot answer stays with the providers of
// this extension: they ask `serverHover`, `serverDefinition` and `serverCompletions` first, so the features of the client itself are
// silenced in the middleware and nothing shows twice.

import * as os from "node:os";
import * as path from "node:path";
import * as vscode from "vscode";
import {
  CompletionRequest,
  DefinitionRequest,
  DidSaveTextDocumentNotification,
  HoverRequest,
  LanguageClient,
  RevealOutputChannelOn,
  type ServerCapabilities,
  State,
} from "vscode-languageclient/node";
import { runProcess } from "./compiler";
import { formatXlangDocument } from "./formatter";
import { resolveCliPath } from "./paths";
import { executableName, installNewestServer, installedServer, removeOldServers } from "./serverBinary";

const settings = () => vscode.workspace.getConfiguration("xlang");

/** The settings only the extension knows: the server checks a file as `xl build` does, without them. */
const EDITOR_CHECK_SETTINGS = ["defines", "target", "safety", "optLevel", "extraArgs", "noStd", "diagnosticsOnType"];

/** The settings a running server was started with. */
export const SERVER_SETTINGS = ["server", "cliPath", "compilerPath", "stdPath", "useXlEnv"].map((name) => `xlang.${name}`);

const editorChecks = (): boolean =>
  EDITOR_CHECK_SETTINGS.some((name) => {
    const value = settings().get<unknown>(name);
    return Array.isArray(value) ? value.length > 0 : Boolean(value);
  });

let client: LanguageClient | undefined;
let command = "";
let state = "not started";
/** Starts and stops run one after the other. */
let queue: Promise<void> = Promise.resolve();

const running = (): LanguageClient | undefined => (client?.state === State.Running ? client : undefined);

/** Whether the diagnostics come from the server; otherwise the extension runs `xlc --check` itself. */
export const serverDiagnoses = (): boolean => running() !== undefined && !editorChecks();

/** One line for *Show Compiler, Std and Module Roots*. */
export function serverStatus(): string {
  const info = running()?.initializeResult?.serverInfo;
  return info ? `${command} (${info.version ?? "unknown version"})${serverDiagnoses() ? "" : ", diagnostics by the extension"}` : state;
}

/** The server to start: the setting, `xl-lsp` on PATH, the newest download. */
async function findServer(storage: string, output: vscode.OutputChannel): Promise<string | undefined> {
  const configured = settings().get<string>("server.path", "").trim();
  if (configured) {
    return configured;
  }
  for (const dir of (process.env.PATH ?? "").split(path.delimiter).filter(Boolean)) {
    const file = vscode.Uri.file(path.join(dir, executableName(process.platform)));
    try {
      if ((await vscode.workspace.fs.stat(file)).type & vscode.FileType.File) {
        return file.fsPath;
      }
    } catch {
      // not here
    }
  }
  const installed = installedServer(storage);
  if (!settings().get<boolean>("server.download", true)) {
    return installed;
  }
  const newest = installNewestServer(storage).catch((error: unknown) => {
    output.appendLine(`xl-lsp was not downloaded: ${error instanceof Error ? error.message : String(error)}`);
    return undefined;
  });
  if (installed) {
    // Start at once; a newer release is used from the next start on.
    return installed;
  }
  const server = await vscode.window.withProgress({ location: vscode.ProgressLocation.Window, title: "Downloading xl-lsp" }, () => newest);
  if (server) {
    removeOldServers(storage, server);
  }
  return server;
}

async function start(context: vscode.ExtensionContext, output: vscode.OutputChannel, changed: () => void): Promise<void> {
  if (!settings().get<boolean>("server.enabled", true)) {
    state = "off (xlang.server.enabled)";
    return;
  }
  // The server resolves a build with `xl env` and formats with `xl fmt`; without them it has nothing to say.
  const cli = resolveCliPath();
  const usable = settings().get<boolean>("useXlEnv", true) && (await runProcess(cli, ["version"], os.homedir(), 10_000).then((r) => r.code === 0, () => false));
  if (!usable) {
    state = "not started: it needs the xl tool";
    return;
  }
  const server = await findServer(context.globalStorageUri.fsPath, output);
  if (!server) {
    state = "not found";
    return;
  }
  command = server;

  const env: NodeJS.ProcessEnv = { ...process.env, XL: cli };
  for (const [name, setting] of [["XLC", "compilerPath"], ["XLANG_STD", "stdPath"]]) {
    const value = settings().get<string>(setting, "").trim();
    if (value) {
      env[name] = value;
    }
  }
  const next = new LanguageClient(
    "xlang.server",
    "xlang language server",
    { command: server, options: { env } },
    {
      documentSelector: [{ scheme: "file", language: "xlang" }],
      outputChannel: output,
      revealOutputChannelOn: RevealOutputChannelOn.Never,
      diagnosticCollectionName: "xl-lsp",
      middleware: {
        handleDiagnostics: (uri, diagnostics, publish) => {
          if (serverDiagnoses() && settings().get<boolean>("enableDiagnostics", true)) {
            publish(uri, diagnostics);
          }
        },
        provideHover: () => undefined,
        provideDefinition: () => undefined,
        provideCompletionItem: () => undefined,
      },
    }
  );
  next.onDidChangeState(({ newState }) => newState !== State.Starting && changed());
  client = next;
  try {
    await next.start();
  } catch (error: unknown) {
    state = `failed to start: ${error instanceof Error ? error.message : String(error)}`;
    output.appendLine(`xl-lsp ${state}`);
    client = undefined;
  }
}

async function stop(): Promise<void> {
  const old = client;
  client = undefined;
  state = "stopped";
  // A client that never came up, or whose server died, has nothing to shut down.
  await old?.dispose().catch(() => undefined);
}

/** Starts the server, or restarts it with the current settings. `changed` runs whenever it comes up or goes away. */
export function restartServer(context: vscode.ExtensionContext, output: vscode.OutputChannel, changed: () => void): Promise<void> {
  queue = queue.then(stop).then(() => start(context, output, changed)).then(changed);
  return queue;
}

export function stopServer(): Promise<void> {
  queue = queue.then(stop);
  return queue;
}

/** Drops what the server published and, when the diagnostics are its job, makes it check the open documents again. */
export function recheckWithServer(): void {
  const server = running();
  server?.diagnostics?.clear();
  if (!server || !serverDiagnoses() || !settings().get<boolean>("enableDiagnostics", true)) {
    return;
  }
  for (const document of vscode.workspace.textDocuments) {
    if (document.languageId === "xlang" && document.uri.scheme === "file") {
      void server.sendNotification(DidSaveTextDocumentNotification.type, server.code2ProtocolConverter.asSaveTextDocumentParams(document));
    }
  }
}

/** The extension's own formatter is registered only while no server formats: VS Code asks which to use when there are two. */
export function registerFormatter(): { update(): void; dispose(): void } {
  let own: vscode.Disposable | undefined;
  const update = () => {
    const served = Boolean(running()?.initializeResult?.capabilities.documentFormattingProvider);
    if (served) {
      own?.dispose();
      own = undefined;
    } else {
      own ??= vscode.languages.registerDocumentFormattingEditProvider("xlang", {
        provideDocumentFormattingEdits: (document) => formatXlangDocument(document, settings().get<number>("formatter.tabSize", 4)),
      });
    }
  };
  update();
  return { update, dispose: () => own?.dispose() };
}

/** Sends a request the server announced; undefined when it did not, or when it fails. */
async function ask<T>(document: vscode.TextDocument, capability: keyof ServerCapabilities, send: (server: LanguageClient) => Promise<T>): Promise<T | undefined> {
  const server = running();
  if (!server?.initializeResult?.capabilities[capability] || document.uri.scheme !== "file") {
    return undefined;
  }
  try {
    return await send(server);
  } catch {
    return undefined;
  }
}

export const serverHover = (document: vscode.TextDocument, position: vscode.Position, token: vscode.CancellationToken) =>
  ask(document, "hoverProvider", async (server) =>
    server.protocol2CodeConverter.asHover(
      await server.sendRequest(HoverRequest.type, server.code2ProtocolConverter.asTextDocumentPositionParams(document, position), token)
    )
  );

export const serverDefinition = (document: vscode.TextDocument, position: vscode.Position, token: vscode.CancellationToken) =>
  ask(document, "definitionProvider", async (server) => {
    const found = await server.protocol2CodeConverter.asDefinitionResult(
      await server.sendRequest(DefinitionRequest.type, server.code2ProtocolConverter.asTextDocumentPositionParams(document, position), token)
    );
    return Array.isArray(found) && found.length === 0 ? undefined : found;
  });

export const serverCompletions = (
  document: vscode.TextDocument,
  position: vscode.Position,
  context: vscode.CompletionContext,
  token: vscode.CancellationToken
) =>
  ask(document, "completionProvider", async (server) => {
    const found = await server.protocol2CodeConverter.asCompletionResult(
      await server.sendRequest(CompletionRequest.type, server.code2ProtocolConverter.asCompletionParams(document, position, context), token)
    );
    return Array.isArray(found) ? found : found?.items;
  });
