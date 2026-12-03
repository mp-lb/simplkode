import * as Schema from "effect/Schema";

/**
 * What the organizer's model answers for a new chat: a label (empty when
 * the message doesn't say enough), tags, the slugs of the repos it
 * should work on, and whether in new worktrees.
 */
export const OrganizerAnswer = Schema.Struct({
  label: Schema.String,
  tags: Schema.Array(Schema.String),
  repos: Schema.Array(Schema.String),
  worktrees: Schema.Boolean,
});
export type OrganizerAnswer = typeof OrganizerAnswer.Type;
