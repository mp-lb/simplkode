import * as Schema from "effect/Schema";

/** Another app whose chats can be imported: T3 Code or Claude Code. */
export const ChatImportSource = Schema.Literals(["t3", "claude"]);
export type ChatImportSource = typeof ChatImportSource.Type;
