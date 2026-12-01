import type { AssistantEntry } from "@mp-lb/simplcode-sessions"
import Markdown, { defaultUrlTransform } from "react-markdown"
import remarkGfm from "remark-gfm"
import { MarkdownImage } from "./MarkdownImage"

// Keeps file:// image sources, which the default drops; MarkdownImage loads them.
const urlTransform = (url: string) =>
  url.startsWith("file://") ? url : defaultUrlTransform(url)

/** What the agent wrote, rendered as markdown while it streams. */
export function AssistantMessage({ entry }: { entry: AssistantEntry }) {
  return (
    <div className="markdown text-sm">
      <Markdown
        remarkPlugins={[remarkGfm]}
        urlTransform={urlTransform}
        components={{ img: MarkdownImage }}
      >
        {entry.text}
      </Markdown>
      {entry.streaming ? (
        <span className="animate-pulse text-muted-foreground">▍</span>
      ) : null}
    </div>
  )
}
