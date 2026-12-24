import { afterEach, beforeEach, expect, test } from "bun:test";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { archiveName, checksumOf, compareTags, installedServer, removeOldServers } from "../src/serverBinary";

let dir = "";
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "xl-vscode-server-"));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

test("archive names are the ones of the xl-lsp releases", () => {
  expect(archiveName("v0.2.0", "darwin", "arm64")).toBe("xl-lsp_0.2.0_darwin_arm64.tar.gz");
  expect(archiveName("v0.2.0", "linux", "x64")).toBe("xl-lsp_0.2.0_linux_amd64.tar.gz");
  expect(archiveName("v0.2.0", "win32", "x64")).toBe("xl-lsp_0.2.0_windows_amd64.zip");
  expect(archiveName("v0.2.0", "win32", "arm64")).toBe("xl-lsp_0.2.0_windows_amd64.zip");
  expect(archiveName("v0.2.0", "linux", "ia32")).toBeUndefined();
  expect(archiveName("v0.2.0", "freebsd", "x64")).toBeUndefined();
});

test("a checksum is found by the whole file name", () => {
  const text = "AA11  xl-lsp_0.2.0_linux_amd64.tar.gz\nbb22 *xl-lsp_0.2.0_windows_amd64.zip\n";
  expect(checksumOf(text, "xl-lsp_0.2.0_linux_amd64.tar.gz")).toBe("aa11");
  expect(checksumOf(text, "xl-lsp_0.2.0_windows_amd64.zip")).toBe("bb22");
  expect(checksumOf(text, "xl-lsp_0.2.0_linux")).toBeUndefined();
});

test("tags are ordered by version", () => {
  const sorted = ["v0.10.0", "v0.2.0", "v1.0.0-rc.10", "v1.0.0", "v1.0.0-rc.9"].sort(compareTags);
  expect(sorted).toEqual(["v0.2.0", "v0.10.0", "v1.0.0-rc.9", "v1.0.0-rc.10", "v1.0.0"]);
});

test("the newest complete download is used and the others are removed", () => {
  expect(installedServer(path.join(dir, "missing"), "linux")).toBeUndefined();
  for (const tag of ["v0.2.0", "v0.10.0"]) {
    fs.mkdirSync(path.join(dir, tag));
    fs.writeFileSync(path.join(dir, tag, "xl-lsp"), "");
  }
  fs.mkdirSync(path.join(dir, "v0.11.0")); // no binary in it
  fs.mkdirSync(path.join(dir, ".download-x"));
  const server = installedServer(dir, "linux");
  expect(server).toBe(path.join(dir, "v0.10.0", "xl-lsp"));
  removeOldServers(dir, server!);
  expect(fs.readdirSync(dir).sort()).toEqual([".download-x", "v0.10.0"]);
});
