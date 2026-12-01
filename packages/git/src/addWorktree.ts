import { runGit } from "./runGit.ts";

/**
 * Adds a worktree of the repo at `checkout` at `path`, on a new branch
 * `branch` starting from what the checkout has checked out (its `HEAD`).
 * Fails, changing nothing, if the branch or the folder already exists.
 */
export const addWorktree = (checkout: string, path: string, branch: string) =>
  runGit(["worktree", "add", "-b", branch, path, "HEAD"], {
    cwd: checkout,
    timeoutMs: 120_000,
  });
