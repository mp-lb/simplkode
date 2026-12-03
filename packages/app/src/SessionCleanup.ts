import * as Schema from "effect/Schema";
import { CleanupProblem } from "./CleanupProblem.ts";

/**
 * Removing an archived session's worktrees:
 * - `cleaning`: under way;
 * - `failed`: done, but some worktrees are still there, each in `problems`.
 * Once every worktree is gone the session has no cleanup.
 */
export const SessionCleanup = Schema.Struct({
  state: Schema.Literals(["cleaning", "failed"]),
  /** The worktrees that couldn't be removed; empty while cleaning. */
  problems: Schema.Array(CleanupProblem),
});
export type SessionCleanup = typeof SessionCleanup.Type;
