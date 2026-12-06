import * as Schema from "effect/Schema";
import { UtcTimestamp } from "../UtcTimestamp.ts";
import { QuickChatModelChoice } from "./QuickChatModelChoice.ts";

/** One message in a quick chat: the user's question or a model's answer. */
export const QuickChatMessage = Schema.Struct({
  id: Schema.String,
  role: Schema.Literals(["user", "assistant"]),
  text: Schema.String,
  createdAt: UtcTimestamp,
  /** The model asked (for a question) or that answered; the same for both of a pair. */
  model: QuickChatModelChoice,
  /**
   * An answer's state: `streaming` while it arrives, `done`, `stopped` by
   * the user, or `failed` (with `error`). Questions are always `done`.
   */
  status: Schema.Literals(["streaming", "done", "stopped", "failed"]),
  /** Why the answer failed; null otherwise. */
  error: Schema.NullOr(Schema.String),
});
export type QuickChatMessage = typeof QuickChatMessage.Type;
