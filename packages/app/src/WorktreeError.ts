import * as Schema from "effect/Schema";

/**
 * Why a worktree call failed:
 * - `not_found`: no such repo, or no such worktree of it;
 * - `unsupported`: the repo's type has no worktrees, such as a plain folder;
 * - `exists`: the worktree's folder is already there;
 * - `not_managed`: it isn't in the worktrees folder, so the app leaves it be;
 * - `dirty`: it has changes removing it would lose (remove it with `force`);
 * - `locked`: it's locked;
 * - `failed`: Git failed, with its message.
 */
export class WorktreeError extends Schema.TaggedError<WorktreeError>()(
  "WorktreeError",
  {
    reason: Schema.Literals([
      "not_found",
      "unsupported",
      "exists",
      "not_managed",
      "dirty",
      "locked",
      "failed",
    ]),
    message: Schema.String,
  },
) {}
