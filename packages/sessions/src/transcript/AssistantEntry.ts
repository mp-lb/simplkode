import * as Schema from "effect/Schema";

/** Markdown the agent wrote. `streaming` while more text may follow. */
export const AssistantEntry = Schema.Struct({
  type: Schema.Literal("assistant"),
  id: Schema.String,
  at: Schema.String,
  text: Schema.String,
  streaming: Schema.Boolean,
});
export type AssistantEntry = typeof AssistantEntry.Type;
