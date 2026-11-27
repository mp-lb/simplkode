import type { EnvironmentId } from "@mp-lb/simplcode-contracts"
import Markdown from "react-markdown"
import remarkGfm from "remark-gfm"
import type { TimelineEntry } from "~/session-logic"
import { AssistantMessage } from "./AssistantMessage"
import { ReasoningRow } from "./ReasoningRow"
import { UserMessage } from "./UserMessage"
import { WorkRow } from "./WorkRow"

/** One row of a session's timeline (T3 Code's TimelineEntry). */
export function TimelineRow({
  environmentId,
  entry,
}: {
  environmentId: EnvironmentId
  entry: TimelineEntry
}) {
  if (entry.kind === "message")
    return entry.message.role === "user" ? (
      <UserMessage environmentId={environmentId} message={entry.message} />
    ) : (
      <AssistantMessage message={entry.message} />
    )

  if (entry.kind === "work")
    return entry.entry.itemType === "reasoning" ? (
      <ReasoningRow entry={entry.entry} />
    ) : (
      <WorkRow entry={entry.entry} />
    )

  if (entry.kind === "proposed-plan")
    return (
      <div className="markdown border p-3 text-sm">
        <Markdown remarkPlugins={[remarkGfm]}>
          {entry.proposedPlan.planMarkdown}
        </Markdown>
      </div>
    )

  if (entry.kind === "sent-message")
    return <div className="text-xs text-muted-foreground">{entry.text}</div>

  return null
}
