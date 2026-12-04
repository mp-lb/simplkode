import * as Schema from "effect/Schema";

/** Why an integration's action didn't work, said for the user. */
export class IntegrationFailed extends Schema.TaggedError<IntegrationFailed>()(
  "IntegrationFailed",
  { message: Schema.String },
) {}
