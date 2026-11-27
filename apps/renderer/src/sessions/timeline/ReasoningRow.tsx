import { Brain, ChevronRight } from "lucide-react"
import Markdown from "react-markdown"
import remarkGfm from "remark-gfm"
import type { WorkLogEntry } from "~/session-logic"

/** The agent's thinking: collapsed to a line, open to read it in full. */
export function ReasoningRow({ entry }: { entry: WorkLogEntry }) {
  // Some models think without sharing the text; then there's nothing to open.
  if (!entry.detail)
    return (
      <div className="flex items-center gap-1.5 pl-4.5 text-xs text-muted-foreground">
        <Brain className="size-3.5" />
        <span className="font-medium">{entry.label}</span>
      </div>
    )

  return (
    <details className="group text-xs text-muted-foreground">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 select-none">
        <ChevronRight className="size-3 transition-transform group-open:rotate-90" />
        <Brain className="size-3.5" />
        <span className="font-medium">{entry.label}</span>
        {entry.toolLifecycleStatus === "inProgress" ? (
          <span className="animate-pulse">…</span>
        ) : null}
      </summary>
      <div className="markdown mt-1 border-l-2 pl-3 italic">
        <Markdown remarkPlugins={[remarkGfm]}>{entry.detail}</Markdown>
      </div>
    </details>
  )
}
