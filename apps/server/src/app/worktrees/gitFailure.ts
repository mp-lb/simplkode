import { WorktreeError } from "@mp-lb/simplkode-app";
import type { GitError } from "@mp-lb/simplkode-git";

/** A Git failure as a worktree call's error, with Git's own message. */
export const gitFailure = (error: GitError) =>
  new WorktreeError({ reason: "failed", message: error.message });
