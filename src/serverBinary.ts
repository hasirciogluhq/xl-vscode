// The language server binary (https://github.com/hasirciogluhq/xl-lsp): the names of its release archives, and downloading the newest
// release into a directory of the extension as `<dir>/<tag>/xl-lsp`. No vscode import: bun test covers it.

import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { promisify } from "node:util";

const REPOSITORY = "https://github.com/hasirciogluhq/xl-lsp";
const TAG = /^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

const run = promisify(execFile);

export const executableName = (platform: string): string => (platform === "win32" ? "xl-lsp.exe" : "xl-lsp");

/** The archive of release `tag` for a platform, as `scripts/dist.sh` of xl-lsp names it; undefined when there is none. */
export function archiveName(tag: string, platform: string, arch: string): string | undefined {
  const os = { darwin: "darwin", linux: "linux", win32: "windows" }[platform];
  // Windows on Arm runs the amd64 build.
  const cpu = platform === "win32" && arch === "arm64" ? "amd64" : { x64: "amd64", arm64: "arm64" }[arch];
  return os && cpu ? `xl-lsp_${tag.replace(/^v/, "")}_${os}_${cpu}.${platform === "win32" ? "zip" : "tar.gz"}` : undefined;
}

/** The SHA-256 of `file` in a `checksums.txt` (`<hex>  <file>` lines). */
export function checksumOf(checksums: string, file: string): string | undefined {
  for (const line of checksums.split("\n")) {
    const [sum, name] = line.trim().split(/\s+/);
    if (name?.replace(/^\*/, "") === file) {
      return sum.toLowerCase();
    }
  }
  return undefined;
}

/** Orders release tags by version; a pre-release comes before its release. */
export function compareTags(a: string, b: string): number {
  const parts = (tag: string) => /^v(\d+)\.(\d+)\.(\d+)(-.*)?$/.exec(tag) ?? [];
  const [x, y] = [parts(a), parts(b)];
  for (const i of [1, 2, 3]) {
    const order = Number(x[i] ?? -1) - Number(y[i] ?? -1);
    if (order !== 0) {
      return order;
    }
  }
  if (!x[4] || !y[4]) {
    return Number(!x[4]) - Number(!y[4]);
  }
  return x[4].localeCompare(y[4], "en", { numeric: true });
}

/** The newest server downloaded into `dir`. */
export function installedServer(dir: string, platform: string = process.platform): string | undefined {
  let tags: string[];
  try {
    tags = fs.readdirSync(dir).filter((name) => TAG.test(name));
  } catch {
    return undefined;
  }
  return tags
    .sort((a, b) => compareTags(b, a))
    .map((tag) => path.join(dir, tag, executableName(platform)))
    .find((file) => fs.existsSync(file));
}

async function get(url: string): Promise<Buffer> {
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!response.ok) {
    throw new Error(`${url}: HTTP ${response.status}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

/** The tag of the newest stable release: where `releases/latest` redirects to. The REST API would answer too, but limits anonymous callers. */
async function newestTag(): Promise<string> {
  const response = await fetch(`${REPOSITORY}/releases/latest`, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(30_000) });
  const tag = /\/releases\/tag\/([^/?#]+)$/.exec(response.headers.get("location") ?? "")?.[1];
  if (!tag || !TAG.test(tag)) {
    throw new Error(`${REPOSITORY}/releases/latest names no release (HTTP ${response.status})`);
  }
  return tag;
}

/** Downloads the newest release into `dir` unless it is there, checks its SHA-256 and returns the path of the server. */
export async function installNewestServer(dir: string): Promise<string> {
  const { platform, arch } = process;
  const tag = await newestTag();
  const target = path.join(dir, tag);
  const server = path.join(target, executableName(platform));
  if (fs.existsSync(server)) {
    return server;
  }
  const archive = archiveName(tag, platform, arch);
  if (!archive) {
    throw new Error(`xl-lsp has no build for ${platform} ${arch}`);
  }
  const base = `${REPOSITORY}/releases/download/${tag}`;
  const [bytes, checksums] = await Promise.all([get(`${base}/${archive}`), get(`${base}/checksums.txt`)]);
  if (createHash("sha256").update(bytes).digest("hex") !== checksumOf(checksums.toString(), archive)) {
    throw new Error(`the SHA-256 of ${archive} does not match checksums.txt`);
  }

  // Unpacked next to the target and renamed, so a window that starts meanwhile never sees half a server.
  fs.mkdirSync(dir, { recursive: true });
  const temp = fs.mkdtempSync(path.join(dir, ".download-"));
  try {
    fs.writeFileSync(path.join(temp, archive), bytes);
    // The tar of Windows (bsdtar) reads zip files; another tar first on PATH, such as the one of Git, does not.
    const tar = platform === "win32" ? path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe") : "tar";
    await run(tar, ["-xf", archive], { cwd: temp, windowsHide: true });
    fs.rmSync(path.join(temp, archive));
    fs.chmodSync(path.join(temp, executableName(platform)), 0o755);
    try {
      fs.renameSync(temp, target);
    } catch (error) {
      if (!fs.existsSync(server)) {
        throw error;
      }
      // Another window was faster.
    }
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
  return server;
}

/** Removes the downloads in `dir` that `server` is not in. One that is in use (Windows) stays until the next time. */
export function removeOldServers(dir: string, server: string): void {
  for (const name of fs.readdirSync(dir)) {
    if (TAG.test(name) && name !== path.basename(path.dirname(server))) {
      try {
        fs.rmSync(path.join(dir, name), { recursive: true, force: true });
      } catch {
        // in use
      }
    }
  }
}
