import * as Schema from "effect/Schema";
import { SessionRepo } from "./SessionRepo.ts";

/**
 * Repos ready for a new session: the session's repos (with any worktrees
 * just made) and instructions telling the agent where they are, for the
 * sessions interface's `start`.
 */
export const PreparedRepos = Schema.Struct({
  repos: Schema.Array(SessionRepo),
  instructions: Schema.String,
});
export type PreparedRepos = typeof PreparedRepos.Type;
