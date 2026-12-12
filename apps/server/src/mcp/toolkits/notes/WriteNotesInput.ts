import { NOTES_MAX_LENGTH } from "@mp-lb/simplkode-app";
import * as Schema from "effect/Schema";

/** Input schema for the `write_notes` MCP tool. */
export const WriteNotesInput = Schema.Struct({
  notes: Schema.String.check(Schema.isMaxLength(NOTES_MAX_LENGTH)).annotate({
    description: `The chat's new notes as Markdown, replacing the old ones (at most ${NOTES_MAX_LENGTH} characters). Empty clears them.`,
  }),
});
export type WriteNotesInput = typeof WriteNotesInput.Type;
