import * as Schema from "effect/Schema";

/**
 * Why a Git command failed:
 * - `not_installed`: there's no `git` on the PATH;
 * - `timed_out`: it ran too long and was stopped;
 * - `failed`: it ran and exited with an error (`exitCode`, and Git's own
 *   message as `message`).
 */
export class GitError extends Schema.TaggedError<GitError>()("GitError", {
  reason: Schema.Literals(["not_installed", "timed_out", "failed"]),
  message: Schema.String,
  exitCode: Schema.NullOr(Schema.Number),
}) {}
