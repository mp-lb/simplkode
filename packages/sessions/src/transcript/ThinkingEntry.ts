import * as Schema from "effect/Schema";

/** The agent's reasoning. Some models report that they thought, but not what. */
export const ThinkingEntry = Schema.Struct({
  type: Schema.Literal("thinking"),
  id: Schema.String,
  at: Schema.String,
  text: Schema.String,
  streaming: Schema.Boolean,
});
export type ThinkingEntry = typeof ThinkingEntry.Type;
