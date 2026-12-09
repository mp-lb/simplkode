import * as Schema from "effect/Schema";

/** Output schema for the `read_notes` and `write_notes` MCP tools. */
export const NotesResult = Schema.Struct({
  notes: Schema.String.annotate({
    description: "The chat's notes; empty when it has none.",
  }),
  maxLength: Schema.Number.annotate({
    description: "The most characters the notes can hold.",
  }),
});
export type NotesResult = typeof NotesResult.Type;
