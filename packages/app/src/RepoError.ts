import * as Schema from "effect/Schema";

/**
 * Why a repo couldn't be saved or flushed:
 * - `not_found`: there's no repo with that id;
 * - `slug_taken`: another repo has its slug (ignoring case);
 * - `remote_mismatch`: its remote URL doesn't fit its type, such as a
 *   `github` repo whose remote isn't on GitHub;
 * - `write_failed`: `.simplcode/config.yaml` couldn't be written on disk;
 * - `invalid_import`: an import's repos can't all be saved, such as two
 *   with one slug or a remote that doesn't fit its type. Nothing is changed;
 * - `clone_failed`: it couldn't be cloned, such as when its folder already
 *   exists, its type has nothing to clone, or Git failed.
 */
export class RepoError extends Schema.TaggedError<RepoError>()("RepoError", {
  reason: Schema.Literals([
    "not_found",
    "slug_taken",
    "remote_mismatch",
    "write_failed",
    "invalid_import",
    "clone_failed",
  ]),
  message: Schema.String,
}) {}
