import * as Schema from "effect/Schema";
import { RepoId } from "./RepoId.ts";

/**
 * A worktree an archived session's cleanup couldn't remove, and why:
 * - `dirty`: it has uncommitted or untracked changes (clean up with force
 *   to discard them);
 * - `locked`: it's locked (`git worktree lock`);
 * - `failed`: Git failed, with its message.
 */
export const CleanupProblem = Schema.Struct({
  repoId: RepoId,
  path: Schema.String,
  reason: Schema.Literals(["dirty", "locked", "failed"]),
  message: Schema.String,
});
export type CleanupProblem = typeof CleanupProblem.Type;
