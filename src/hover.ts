import * as vscode from "vscode";
import { catalogToHover, findCatalogEntry } from "./builtins";
import { DIAGNOSTIC_CODES } from "./diagnosticCodes";
import { getLanguageIndex } from "./languageIndex";
import { serverDefinition, serverHover } from "./server";
import { symbolToHover } from "./symbols";

const IDENT = /[A-Za-z_]\w*/;
const CODE = /\b[EW]\d{4}\b/;

export function registerHover(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.languages.registerHoverProvider("xlang", {
      async provideHover(document, position, token) {
        const index = getLanguageIndex();

        const codeRange = document.getWordRangeAtPosition(position, CODE);
        if (codeRange) {
          const code = document.getText(codeRange);
          const info = DIAGNOSTIC_CODES[code];
          if (info) {
            const md = new vscode.MarkdownString(
              `**${code}** (${info.severity}) ${info.title}\n\nRun \`xlc --explain ${code}\` for the long form, or use the command *xlang: Explain Diagnostic Code*.`
            );
            return new vscode.Hover(md, codeRange);
          }
        }

        const word = document.getWordRangeAtPosition(position, IDENT);
        if (!word) {
          return null;
        }
        const name = document.getText(word);

        const served = await serverHover(document, position, token);
        if (served) {
          return served;
        }

        // `a.b`: resolve through the type of `a`.
        const before = document.lineAt(position.line).text.slice(0, word.start.character);
        const chain = /([A-Za-z_]\w*(?:\s*\.\s*[A-Za-z_]\w*)*)\s*\.\s*$/.exec(before);
        if (chain) {
          const members = index.resolveMemberAccess(document, chain[1], position.line);
          const sym = members.find((s) => s.name === name);
          if (sym) {
            return new vscode.Hover(symbolToHover(sym), word);
          }
          return null;
        }

        const sym = index.findSymbol(document, name, position.line);
        if (sym) {
          return new vscode.Hover(symbolToHover(sym), word);
        }

        const catalog = findCatalogEntry(name);
        if (catalog) {
          return new vscode.Hover(catalogToHover(catalog), word);
        }
        return null;
      },
    })
  );
}

export function registerDefinitions(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.languages.registerDefinitionProvider("xlang", {
      async provideDefinition(document, position, token) {
        const index = getLanguageIndex();

        // A module path inside an import string jumps to the module file.
        const lineText = document.lineAt(position.line).text;
        const importMatch = /^\s*(?:from|import|export)\b.*?"([^"]+)"/.exec(lineText);
        if (importMatch) {
          const start = lineText.indexOf(`"${importMatch[1]}"`);
          if (position.character >= start && position.character <= start + importMatch[1].length + 2) {
            const mod = index.getModule(importMatch[1], document.uri.fsPath);
            if (mod) {
              return new vscode.Location(vscode.Uri.file(mod.filePath), new vscode.Position(0, 0));
            }
          }
        }

        const word = document.getWordRangeAtPosition(position, IDENT);
        if (!word) {
          return null;
        }
        const served = await serverDefinition(document, position, token);
        if (served) {
          return served;
        }
        const name = document.getText(word);
        const before = lineText.slice(0, word.start.character);
        const chain = /([A-Za-z_]\w*(?:\s*\.\s*[A-Za-z_]\w*)*)\s*\.\s*$/.exec(before);
        const sym = chain
          ? index.resolveMemberAccess(document, chain[1], position.line).find((s) => s.name === name)
          : index.findSymbol(document, name, position.line);
        if (sym?.filePath) {
          return new vscode.Location(
            vscode.Uri.file(sym.filePath),
            new vscode.Position(sym.line, 0)
          );
        }
        return null;
      },
    })
  );
}
