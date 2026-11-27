import type { SessionItem } from "@mp-lb/simplcode-session"
import { Markdown } from "./Markdown"
import { ToolCallItem } from "./ToolCallItem"

export function TimelineItem({ item }: { item: SessionItem }) {
  switch (item.kind) {
    case "user_message":
      return (
        <div className="max-w-[80%] self-end bg-muted px-3 py-2 text-sm whitespace-pre-wrap">
          {item.text}
        </div>
      )
    case "assistant_message":
      return <Markdown text={item.text} />
    case "tool_call":
      return <ToolCallItem item={item} />
    case "error":
      return (
        <p role="alert" className="text-sm text-destructive">
          {item.message}
        </p>
      )
  }
}
