import * as Schema from "effect/Schema";

/** Output schema for the `read_session` and `update_session` MCP tools. */
export const SessionDetails = Schema.Struct({
  name: Schema.String.annotate({
    description: "The chat's name in the sidebar.",
  }),
  notes: Schema.String.annotate({
    description:
      "The user's short private notes under the chat's header; empty when it has none.",
  }),
  notesMaxLength: Schema.Number.annotate({
    description: "The most characters the notes can hold.",
  }),
  pinned: Schema.Boolean,
  tags: Schema.Array(Schema.String),
  snoozedUntil: Schema.NullOr(Schema.String).annotate({
    description:
      "When the snooze ends (ISO 8601, UTC), or null when the chat isn't snoozed.",
  }),
  snoozeNote: Schema.String.annotate({
    description: "The note the user sees when the snooze ends; empty for none.",
  }),
});
export type SessionDetails = typeof SessionDetails.Type;
