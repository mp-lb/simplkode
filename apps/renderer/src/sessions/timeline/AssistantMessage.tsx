import type { AssistantEntry } from "@mp-lb/simplcode-sessions"
import Markdown from "react-markdown"
import remarkGfm from "remark-gfm"

/** What the agent wrote, rendered as markdown while it streams. */
export function AssistantMessage({ entry }: { entry: AssistantEntry }) {
  return (
    <div className="markdown text-sm">
      <Markdown remarkPlugins={[remarkGfm]}>{entry.text}</Markdown>
      {entry.streaming ? (
        <span className="animate-pulse text-muted-foreground">▍</span>
      ) : null}
    </div>
  )
}
