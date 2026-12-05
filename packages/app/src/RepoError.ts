import * as Schema from "effect/Schema";

/**
 * Why a repo couldn't be saved or flushed:
 * - `not_found`: there's no repo with that id;
 * - `slug_taken`: another repo has its slug (ignoring case);
 * - `remote_mismatch`: its remote URL doesn't fit its type, such as a
 *   `github` repo whose remote isn't on GitHub;
 * - `write_failed`: `.simplcode/config.yaml` couldn't be written on disk.
 */
export class RepoError extends Schema.TaggedError<RepoError>()("RepoError", {
  reason: Schema.Literals([
    "not_found",
    "slug_taken",
    "remote_mismatch",
    "write_failed",
  ]),
  message: Schema.String,
}) {}
