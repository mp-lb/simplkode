import * as Schema from "effect/Schema";
import { QuickChatMessage } from "./QuickChatMessage.ts";
import { QuickChatSummary } from "./QuickChatSummary.ts";

/** A quick chat and its messages, oldest first. */
export const QuickChat = Schema.Struct({
  ...QuickChatSummary.fields,
  messages: Schema.Array(QuickChatMessage),
});
export type QuickChat = typeof QuickChat.Type;
