import * as Schema from "effect/Schema";
import { SessionRepo } from "./SessionRepo.ts";
import { Tag } from "./Tag.ts";

/**
 * Repos ready for a new session: the session's repos (with any worktrees
 * just made), the folders its agent works in (each repo's worktree, or its
 * checkout) and instructions telling the agent where they are, for the
 * sessions interface's `start`; and the repos' tags, which the session
 * starts with as its own.
 */
export const PreparedRepos = Schema.Struct({
  repos: Schema.Array(SessionRepo),
  folders: Schema.Array(Schema.String),
  instructions: Schema.String,
  tags: Schema.Array(Tag),
});
export type PreparedRepos = typeof PreparedRepos.Type;
