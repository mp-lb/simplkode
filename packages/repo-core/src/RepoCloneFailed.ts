import * as Schema from "effect/Schema";

/** Why a repo couldn't be cloned, said for the user. */
export class RepoCloneFailed extends Schema.TaggedError<RepoCloneFailed>()(
  "RepoCloneFailed",
  { message: Schema.String },
) {}
