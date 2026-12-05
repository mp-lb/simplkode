import { execFile } from "node:child_process";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import type { FolderEntry } from "./FolderEntry.ts";

const CACHE_TTL_MS = 10_000;
const MAX_CACHED_FOLDERS = 32;
const MAX_WALK_ENTRIES = 5_000;
const MAX_WALK_DEPTH = 8;
const GIT_TIMEOUT_MS = 3_000;
const GIT_MAX_BUFFER = 16 * 1024 * 1024;

const IGNORED_DIRS = new Set([
  ".git",
  ".hg",
  ".svn",
  "node_modules",
  "dist",
  "build",
  "out",
  ".next",
  ".nuxt",
  ".turbo",
  ".cache",
  ".venv",
  "venv",
  "__pycache__",
  "target",
  "coverage",
]);

type CachedListing = {
  readonly expiresAt: number;
  readonly entries: ReadonlyArray<FolderEntry>;
};

const cache = new Map<string, CachedListing>();

const entriesFromFilePaths = (
  paths: ReadonlyArray<string>,
): ReadonlyArray<FolderEntry> => {
  const directories = new Set<string>();
  const entries: FolderEntry[] = [];

  for (const raw of paths) {
    const file = raw.replaceAll("\\", "/").replace(/^\/+|\/+$/g, "");
    if (file === "") continue;
    entries.push({ path: file, kind: "file" });

    let slash = file.lastIndexOf("/");
    while (slash > 0) {
      const dir = file.slice(0, slash);
      if (directories.has(dir)) break;
      directories.add(dir);
      slash = dir.lastIndexOf("/");
    }
  }

  for (const dir of directories) {
    entries.push({ path: dir, kind: "directory" });
  }

  return entries;
};

const listGitFiles = (root: string): Promise<ReadonlyArray<FolderEntry> | null> =>
  new Promise((resolve) => {
    execFile(
      "git",
      ["-C", root, "ls-files", "--cached", "--others", "--exclude-standard", "-z"],
      {
        encoding: "utf8",
        timeout: GIT_TIMEOUT_MS,
        maxBuffer: GIT_MAX_BUFFER,
      },
      (error, stdout) => {
        if (error) {
          resolve(null);
          return;
        }
        const files = stdout.split("\0").filter((item) => item.length > 0);
        resolve(entriesFromFilePaths(files));
      },
    );
  });

const walkFolder = async (root: string): Promise<ReadonlyArray<FolderEntry>> => {
  const entries: FolderEntry[] = [];
  const queue: Array<{ readonly dir: string; readonly prefix: string; readonly depth: number }> = [
    { dir: root, prefix: "", depth: 0 },
  ];

  while (queue.length > 0 && entries.length < MAX_WALK_ENTRIES) {
    const current = queue.shift()!;
    const children = await readdir(current.dir, { withFileTypes: true }).catch(
      () => null,
    );
    if (!children) continue;

    for (const child of children) {
      if (entries.length >= MAX_WALK_ENTRIES) break;
      if (child.name === ".DS_Store") continue;
      if (child.isDirectory() && IGNORED_DIRS.has(child.name)) continue;

      const relative = current.prefix
        ? `${current.prefix}/${child.name}`
        : child.name;

      if (child.isDirectory()) {
        entries.push({ path: relative, kind: "directory" });
        if (current.depth + 1 < MAX_WALK_DEPTH) {
          queue.push({
            dir: join(current.dir, child.name),
            prefix: relative,
            depth: current.depth + 1,
          });
        }
      } else if (child.isFile() || child.isSymbolicLink()) {
        entries.push({ path: relative, kind: "file" });
      }
    }
  }

  return entries;
};

/**
 * Lists files and directories under `root`, using `git ls-files` inside Git
 * repos (respecting `.gitignore`) and a bounded directory walk elsewhere.
 * Cached briefly per folder so incremental typing stays fast.
 */
export const listFolderEntries = async (
  root: string,
): Promise<ReadonlyArray<FolderEntry>> => {
  const now = Date.now();
  const cached = cache.get(root);
  if (cached && cached.expiresAt > now) return cached.entries;

  const entries = (await listGitFiles(root)) ?? (await walkFolder(root));

  if (cache.size >= MAX_CACHED_FOLDERS) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(root, { expiresAt: now + CACHE_TTL_MS, entries });
  return entries;
};
