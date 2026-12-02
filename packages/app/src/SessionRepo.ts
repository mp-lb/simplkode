import * as Schema from "effect/Schema";
import { RepoId } from "./RepoId.ts";

/**
 * A repo a session works on: in the repo's own checkout (`worktree` null),
 * or in one of its worktrees, by that worktree's full path. The path is
 * kept as it was made, so it holds even if the repo is renamed later.
 */
export const SessionRepo = Schema.Struct({
  id: RepoId,
  worktree: Schema.NullOr(Schema.String),
});
export type SessionRepo = typeof SessionRepo.Type;
