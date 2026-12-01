import { execFile } from "node:child_process";

/**
 * The URL of `folder`'s `origin` remote as Git sees it, or null when it has
 * none (or Git can't be run).
 */
export const gitOrigin = (folder: string) =>
  new Promise<string | null>((resolve) => {
    execFile(
      "git",
      ["remote", "get-url", "origin"],
      { cwd: folder, timeout: 10_000, windowsHide: true },
      (error, stdout) => resolve(error ? null : stdout.trim() || null),
    );
  });
