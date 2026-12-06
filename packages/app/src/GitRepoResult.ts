import * as Schema from "effect/Schema";
import { RepoId } from "./RepoId.ts";

/**
 * How a git action went in one repo:
 * - `synced`, `published`: pulled and pushed, or a new branch pushed;
 * - `needs_publish`: the branch has no upstream yet, and publishing wasn't asked for;
 * - `dirty`, `detached`: not synced, as it has uncommitted changes or isn't on a branch;
 * - `committed`, `nothing_to_commit`: committed every change, or there were none;
 * - `failed`: Git failed (`message` says how).
 */
export const GitRepoResult = Schema.Struct({
  repoId: RepoId,
  slug: Schema.String,
  worktree: Schema.Boolean,
  status: Schema.Literals([
    "synced",
    "published",
    "needs_publish",
    "dirty",
    "detached",
    "committed",
    "nothing_to_commit",
    "failed",
  ]),
  branch: Schema.NullOr(Schema.String),
  message: Schema.String,
});
export type GitRepoResult = typeof GitRepoResult.Type;
