import * as Schema from "effect/Schema";

/**
 * A linked worktree of a repo, as Git has it:
 * - `clean`: nothing would be lost by removing it;
 * - `dirty`: it has uncommitted or untracked changes;
 * - `missing`: its folder is gone, and only Git's record of it is left;
 * - `locked`: it's locked (`git worktree lock`), so it can't be removed.
 */
export const Worktree = Schema.Struct({
  path: Schema.String,
  /** Its branch, or null when it's detached. */
  branch: Schema.NullOr(Schema.String),
  state: Schema.Literals(["clean", "dirty", "missing", "locked"]),
  /**
   * Whether it's in the worktrees folder, so the app made it and may remove
   * it. Worktrees elsewhere (another tool's, say) are only listed.
   */
  managed: Schema.Boolean,
});
export type Worktree = typeof Worktree.Type;
