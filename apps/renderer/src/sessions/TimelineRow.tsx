import Markdown from "react-markdown"
import remarkGfm from "remark-gfm"
import type { TimelineEntry } from "~/session-logic"

/** One row of a session's timeline (T3 Code's TimelineEntry). */
export function TimelineRow({ entry }: { entry: TimelineEntry }) {
  if (entry.kind === "message") {
    const { message } = entry

    if (message.role === "user")
      return (
        <div className="ml-auto max-w-[80%] bg-muted px-3 py-2 text-sm whitespace-pre-wrap">
          {message.text}
        </div>
      )

    return (
      <div className="markdown text-sm">
        <Markdown remarkPlugins={[remarkGfm]}>{message.text}</Markdown>
        {message.streaming ? (
          <span className="animate-pulse text-muted-foreground">▍</span>
        ) : null}
      </div>
    )
  }

  if (entry.kind === "work") {
    const { entry: work } = entry

    return (
      <div
        className={
          work.tone === "error"
            ? "text-xs text-destructive"
            : "text-xs text-muted-foreground"
        }
      >
        <span className="font-medium">{work.toolTitle ?? work.label}</span>
        {work.command ? (
          <code className="ml-2 font-mono">{work.command}</code>
        ) : work.detail ? (
          <span className="ml-2">{work.detail}</span>
        ) : null}
      </div>
    )
  }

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
