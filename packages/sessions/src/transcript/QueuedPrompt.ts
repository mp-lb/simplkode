import * as Schema from "effect/Schema";
import { QueuedPromptId } from "./QueuedPromptId.ts";

/** A prompt waiting for the current turn to end. */
export const QueuedPrompt = Schema.Struct({
  id: QueuedPromptId,
  text: Schema.String,
  /** The names of its attached files. */
  attachmentNames: Schema.Array(Schema.String),
  at: Schema.String,
});
export type QueuedPrompt = typeof QueuedPrompt.Type;
