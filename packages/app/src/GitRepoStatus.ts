import * as Schema from "effect/Schema";
import { RepoId } from "./RepoId.ts";

/** One repo's git status, in the folder a git call targets. */
export const GitRepoStatus = Schema.Struct({
  repoId: RepoId,
  slug: Schema.String,
  /** Whether it's a session's worktree rather than the repo's checkout. */
  worktree: Schema.Boolean,
  folder: Schema.String,
  /** The current branch, or null when HEAD is detached. */
  branch: Schema.NullOr(Schema.String),
  /** The branch it tracks, or null when it has none. */
  upstream: Schema.NullOr(Schema.String),
  ahead: Schema.Number,
  behind: Schema.Number,
  /** Changed files, with Git's two-letter code (such as ` M` or `??`). */
  changes: Schema.Array(
    Schema.Struct({ code: Schema.String, path: Schema.String }),
  ),
  /** The last few commits, newest first. */
  recentCommits: Schema.Array(
    Schema.Struct({
      hash: Schema.String,
      subject: Schema.String,
      when: Schema.String,
    }),
  ),
  /** Why the status couldn't be read, or null when it was. */
  error: Schema.NullOr(Schema.String),
});
export type GitRepoStatus = typeof GitRepoStatus.Type;
