import * as Schema from "effect/Schema";

/** Names a queued prompt, for removing it or sending it now. */
export const QueuedPromptId = Schema.String.pipe(
  Schema.brand("QueuedPromptId"),
);
export type QueuedPromptId = typeof QueuedPromptId.Type;
