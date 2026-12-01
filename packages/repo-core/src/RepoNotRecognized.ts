import * as Schema from "effect/Schema";

/** Why a folder isn't a checkout of a repo type, said for the user. */
export class RepoNotRecognized extends Schema.TaggedError<RepoNotRecognized>()(
  "RepoNotRecognized",
  { message: Schema.String },
) {}
