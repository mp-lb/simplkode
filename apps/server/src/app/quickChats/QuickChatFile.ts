import { QuickChat } from "@mp-lb/simplcode-app";
import * as Schema from "effect/Schema";

const { answering: _answering, ...fields } = QuickChat.fields;

/**
 * A quick chat as stored on disk, `quick-chats/<id>.json` in the data
 * folder: the chat without whether it's answering, which only the running
 * server knows.
 */
export const QuickChatFile = Schema.Struct({
  version: Schema.Literal(1),
  ...fields,
});
export type QuickChatFile = typeof QuickChatFile.Type;
