import * as Schema from "effect/Schema";

/**
 * What the organizer's model answers for a new chat: a label (empty when
 * the message doesn't say enough), tags, the slugs of the repos it
 * should work on, whether in new worktrees, and the agent/model to run
 * with (null when nothing asked for a particular one).
 */
export const OrganizerAnswer = Schema.Struct({
  label: Schema.String,
  tags: Schema.Array(Schema.String),
  repos: Schema.Array(Schema.String),
  worktrees: Schema.Boolean,
  model: Schema.NullOr(
    Schema.Struct({ provider: Schema.String, model: Schema.String }),
  ),
});
export type OrganizerAnswer = typeof OrganizerAnswer.Type;
