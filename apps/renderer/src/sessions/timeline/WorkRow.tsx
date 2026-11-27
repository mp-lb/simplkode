import { cn } from "@/lib/utils"
import type { WorkLogEntry } from "~/session-logic"

/** A tool call or other work the agent did, as one line. */
export function WorkRow({ entry }: { entry: WorkLogEntry }) {
  return (
    <div
      className={cn(
        "text-xs",
        entry.tone === "error" ? "text-destructive" : "text-muted-foreground"
      )}
    >
      <span className="font-medium">{entry.toolTitle ?? entry.label}</span>
      {entry.command ? (
        <code className="ml-2 font-mono">{entry.command}</code>
      ) : entry.detail ? (
        <span className="ml-2">{entry.detail}</span>
      ) : null}
    </div>
  )
}
