import Markdown from "react-markdown"
import remarkGfm from "remark-gfm"
import type { ChatMessage } from "~/types"

/** The agent's reply, rendered as markdown while it streams. */
export function AssistantMessage({ message }: { message: ChatMessage }) {
  return (
    <div className="markdown text-sm">
      <Markdown remarkPlugins={[remarkGfm]}>{message.text}</Markdown>
      {message.streaming ? (
        <span className="animate-pulse text-muted-foreground">▍</span>
      ) : null}
    </div>
  )
}
