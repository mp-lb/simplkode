import { runGit } from "./runGit.ts";

/**
 * Deletes `branch` from the repo at `checkout`, even if it isn't merged.
 * Only for a branch the app just made and nothing else has used.
 */
export const deleteBranch = (checkout: string, branch: string) =>
  runGit(["branch", "-D", branch], { cwd: checkout });
