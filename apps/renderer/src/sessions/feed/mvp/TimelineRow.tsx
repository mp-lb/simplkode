import type { Entry, SessionId } from "@mp-lb/simplcode-sessions"
import { SubagentRow } from "../../subagents/SubagentRow"
import { AssistantMessage } from "./AssistantMessage"
import { NoticeRow } from "./NoticeRow"
import { ThinkingRow } from "./ThinkingRow"
import { ToolRow } from "./ToolRow"
import { UserMessage } from "./UserMessage"

type TimelineRowProps = {
  entry: Entry
  /** The subagent session open beside this transcript, if any. */
  openSessionId: SessionId | null
  onOpenSession: (id: SessionId) => void
}

/** One row of a session's transcript. */
export function TimelineRow({
  entry,
  openSessionId,
  onOpenSession,
}: TimelineRowProps) {
  switch (entry.type) {
    case "user":
      return <UserMessage entry={entry} />
    case "assistant":
      return <AssistantMessage entry={entry} />
    case "thinking":
      return <ThinkingRow entry={entry} />
    case "tool":
      return entry.childSessionId ? (
        <SubagentRow
          entry={entry}
          sessionId={entry.childSessionId}
          open={entry.childSessionId === openSessionId}
          onOpen={onOpenSession}
        />
      ) : (
        <ToolRow entry={entry} />
      )
    case "notice":
      return <NoticeRow entry={entry} />
  }
}
