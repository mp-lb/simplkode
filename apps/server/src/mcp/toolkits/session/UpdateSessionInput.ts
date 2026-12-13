import { NOTES_MAX_LENGTH, Tag } from "@mp-lb/simplkode-app";
import * as Schema from "effect/Schema";

/** Input schema for the `update_session` MCP tool: only the fields given change. */
export const UpdateSessionInput = Schema.Struct({
  name: Schema.optional(
    Schema.String.check(Schema.isTrimmed(), Schema.isNonEmpty()).annotate({
      description: "A new name: a few lowercase words that identify the task.",
    }),
  ),
  notes: Schema.optional(
    Schema.String.check(Schema.isMaxLength(NOTES_MAX_LENGTH)).annotate({
      description: `New notes as Markdown, replacing the old ones (at most ${NOTES_MAX_LENGTH} characters). Empty clears them.`,
    }),
  ),
  pinned: Schema.optional(Schema.Boolean),
  tags: Schema.optional(
    Schema.Array(Tag).annotate({
      description:
        "Every tag the chat should have, replacing the old ones. Letters, numbers, _ and -.",
    }),
  ),
  snoozeUntil: Schema.optional(
    Schema.NullOr(Schema.String).annotate({
      description:
        "Snooze until this ISO 8601 time; null wakes the chat. Snoozing unpins it.",
    }),
  ),
  snoozeNote: Schema.optional(
    Schema.String.check(Schema.isMaxLength(NOTES_MAX_LENGTH)).annotate({
      description:
        "A note the user sees when the snooze ends. Empty clears it.",
    }),
  ),
});
export type UpdateSessionInput = typeof UpdateSessionInput.Type;
