import { WorktreeError } from "@mp-lb/simplcode-app";
import type { GitError } from "@mp-lb/simplcode-git";

/** A Git failure as a worktree call's error, with Git's own message. */
export const gitFailure = (error: GitError) =>
  new WorktreeError({ reason: "failed", message: error.message });
