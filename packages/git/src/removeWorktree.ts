import { runGit } from "./runGit.ts";

/**
 * Removes the worktree at `path` from the repo at `checkout`: its folder and
 * Git's record of it (just the record, if the folder is already gone). Its
 * branch is kept, so no commits are lost. Without `force`, Git refuses a
 * worktree with uncommitted or untracked changes.
 */
export const removeWorktree = (
  checkout: string,
  path: string,
  force: boolean,
) =>
  runGit(["worktree", "remove", ...(force ? ["--force"] : []), path], {
    cwd: checkout,
    // Deleting a big worktree (node_modules and all) can take a while.
    timeoutMs: 600_000,
  });
