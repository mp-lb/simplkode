import * as Schema from "effect/Schema";

/**
 * What `runIntegration` reports as an action goes. It starts with `started`
 * and ends with `done` or `failed`; in between, any of the others.
 */
export const IntegrationEvent = Schema.Union([
  /** The run's id, for answering its prompts. */
  Schema.TaggedStruct("started", { runId: Schema.String }),
  /** What it's doing now, such as "Downloading Antigravity (40%)". */
  Schema.TaggedStruct("progress", { text: Schema.String }),
  /** Some of a command's output. */
  Schema.TaggedStruct("output", { text: Schema.String }),
  /** A page the user needs, opened in their browser unless `opened` is false. */
  Schema.TaggedStruct("url", { url: Schema.String, opened: Schema.Boolean }),
  /**
   * A command for the user to run themselves, in a terminal window it opened
   * for them unless `opened` is false.
   */
  Schema.TaggedStruct("terminal", {
    command: Schema.String,
    opened: Schema.Boolean,
  }),
  /** It's waiting for the user to type something in, sent with `answerIntegration`. */
  Schema.TaggedStruct("prompt", {
    promptId: Schema.String,
    label: Schema.String,
    secret: Schema.Boolean,
  }),
  Schema.TaggedStruct("done", { message: Schema.String }),
  Schema.TaggedStruct("failed", { message: Schema.String }),
]);
export type IntegrationEvent = typeof IntegrationEvent.Type;
