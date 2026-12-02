import * as Schema from "effect/Schema";

/** What the organizer's model answers: a label and tags, or a pass while it can't tell yet. */
export const OrganizerAnswer = Schema.Struct({
  ready: Schema.Boolean,
  label: Schema.String,
  tags: Schema.Array(Schema.String),
});
export type OrganizerAnswer = typeof OrganizerAnswer.Type;
