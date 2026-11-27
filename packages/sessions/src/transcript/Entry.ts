import * as Schema from "effect/Schema";
import { AssistantEntry } from "./AssistantEntry.ts";
import { NoticeEntry } from "./NoticeEntry.ts";
import { ThinkingEntry } from "./ThinkingEntry.ts";
import { ToolEntry } from "./ToolEntry.ts";
import { UserEntry } from "./UserEntry.ts";

/** One row of a session's transcript. */
export const Entry = Schema.Union([
  UserEntry,
  AssistantEntry,
  ThinkingEntry,
  ToolEntry,
  NoticeEntry,
]);
export type Entry = typeof Entry.Type;
