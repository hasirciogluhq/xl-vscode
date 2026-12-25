// The functions of a source an editor can run: `@entry` and every `@test`. No vscode import: bun test covers it.

import { blankBlockComments, stripLine } from "./parser";

export interface Runnable {
  kind: "entry" | "test";
  name: string;
  /** Zero-based line of the `fn`. */
  line: number;
}

const ATTRIBUTE = String.raw`@\w+(?:\([^)]*\))?`;
const RUNNABLE = new RegExp(
  String.raw`^[ \t]*((?:${ATTRIBUTE}\s+)+)(?:export(?:\(\w+\))?\s+)?(?:unsafe\s+)?fn\s+(\w+)`,
  "gm"
);

export function runnables(source: string): Runnable[] {
  const text = blankBlockComments(source).split("\n").map(stripLine).join("\n");
  const found: Runnable[] = [];
  for (const match of text.matchAll(RUNNABLE)) {
    const kind = /@(entry|test)\b/.exec(match[1])?.[1] as Runnable["kind"] | undefined;
    if (kind) {
      const line = text.slice(0, match.index + match[0].length).split("\n").length - 1;
      found.push({ kind, name: match[2], line });
    }
  }
  return found;
}
