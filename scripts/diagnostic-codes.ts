// Writes the compiler's codes of src/diagnosticCodes.ts from the registry of an xlc checkout:
//   bun run scripts/diagnostic-codes.ts <xlc checkout>
import * as path from "node:path";

const [checkout] = process.argv.slice(2);
if (!checkout) {
  console.error("usage: bun run scripts/diagnostic-codes.ts <xlc checkout>");
  process.exit(2);
}
const registry = await Bun.file(path.join(checkout, "src", "util", "diagnostics.xl")).text();
const codes = [...registry.matchAll(/DiagnosticInfo \{ code: "([EW]\d{4})", severity: (\d), title: "((?:[^"\\]|\\.)*)"/g)]
  .map(([, code, severity, title]) => `  ${code}: ${severity === "1" ? "e" : "w"}(${JSON.stringify(JSON.parse(`"${title}"`))}),`)
  .sort();
if (codes.length === 0) {
  throw new Error("no DiagnosticInfo entry found: the registry changed its form");
}

const target = path.join(import.meta.dir, "..", "src", "diagnosticCodes.ts");
const source = await Bun.file(target).text();
const block = /(  \/\/ <xlc>[^\n]*\n)[\s\S]*?(  \/\/ <\/xlc>\n)/;
if (!block.test(source)) {
  throw new Error(`${target} has no <xlc> block`);
}
await Bun.write(target, source.replace(block, (_all, begin: string, end: string) => `${begin}${codes.join("\n")}\n${end}`));
console.log(`${codes.length} codes`);
