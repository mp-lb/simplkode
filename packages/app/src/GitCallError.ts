import * as Schema from "effect/Schema";

/**
 * Why a git call couldn't start:
 * - `disabled`: the Git integration is off;
 * - `not_found`: the session doesn't have that repo.
 *
 * Failures in a repo come back in its result instead.
 */
export class GitCallError extends Schema.TaggedError<GitCallError>()(
  "GitCallError",
  {
    reason: Schema.Literals(["disabled", "not_found"]),
    message: Schema.String,
  },
) {}
