import * as Schema from "effect/Schema";
import { UtcTimestamp } from "../UtcTimestamp.ts";
import { QuickChatId } from "./QuickChatId.ts";
import { QuickChatModelChoice } from "./QuickChatModelChoice.ts";

/** A quick chat as the list shows it, without its messages. */
export const QuickChatSummary = Schema.Struct({
  id: QuickChatId,
  title: Schema.String,
  createdAt: UtcTimestamp,
  /** When its last message was sent or answered. */
  updatedAt: UtcTimestamp,
  /** The model it last asked, which its next question asks unless changed. */
  model: QuickChatModelChoice,
  /** Whether an answer is arriving. */
  answering: Schema.Boolean,
});
export type QuickChatSummary = typeof QuickChatSummary.Type;
