import type { Entry } from "@mp-lb/simplcode-sessions"
import { AssistantMessage } from "./AssistantMessage"
import { NoticeRow } from "./NoticeRow"
import { ThinkingRow } from "./ThinkingRow"
import { ToolRow } from "./ToolRow"
import { UserMessage } from "./UserMessage"

/** One row of a session's transcript. */
export function TimelineRow({ entry }: { entry: Entry }) {
  switch (entry.type) {
    case "user":
      return <UserMessage entry={entry} />
    case "assistant":
      return <AssistantMessage entry={entry} />
    case "thinking":
      return <ThinkingRow entry={entry} />
    case "tool":
      return <ToolRow entry={entry} />
    case "notice":
      return <NoticeRow entry={entry} />
  }
}
