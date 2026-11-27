import type { ToolEntry } from "@mp-lb/simplcode-sessions"
import { ChevronRight, LoaderCircle } from "lucide-react"
import { cn } from "@/lib/utils"
import { toolIcons } from "./toolIcons"

/** An action the agent took, as one line; open it to see its output. */
export function ToolRow({ entry }: { entry: ToolEntry }) {
  const Icon = toolIcons[entry.kind]

  const line = (
    <>
      <Icon className="size-3.5 shrink-0" />
      <code className="truncate font-mono">{entry.title}</code>
      {entry.status === "running" ? (
        <LoaderCircle
          aria-label="Running"
          className="size-3 shrink-0 animate-spin"
        />
      ) : null}
    </>
  )

  const tone =
    entry.status === "failed" ? "text-destructive" : "text-muted-foreground"

  if (!entry.detail)
    return (
      <div
        className={cn("flex min-w-0 items-center gap-1.5 pl-4.5 text-xs", tone)}
      >
        {line}
      </div>
    )

  return (
    <details className={cn("group text-xs", tone)}>
      <summary className="flex min-w-0 cursor-pointer list-none items-center gap-1.5 select-none">
        <ChevronRight className="size-3 shrink-0 transition-transform group-open:rotate-90" />
        {line}
      </summary>
      <pre className="mt-1 max-h-64 overflow-auto border-l-2 pl-3 font-mono whitespace-pre-wrap">
        {entry.detail}
      </pre>
    </details>
  )
}
