import * as Schema from "effect/Schema";

/** A quick chat's id: a UUID the server gives it when its first message is sent. */
export const QuickChatId = Schema.String.check(Schema.isUUID()).pipe(
  Schema.brand("QuickChatId"),
);
export type QuickChatId = typeof QuickChatId.Type;
