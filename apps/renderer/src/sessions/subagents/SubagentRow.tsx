import type { SessionId, ToolEntry } from "@mp-lb/simplcode-sessions"
import { Bot, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { subagentStatus } from "./subagentStatus"
import { subagentSummary } from "./subagentSummary"

type SubagentRowProps = {
  entry: ToolEntry
  sessionId: SessionId
  /** Whether its session is the one open beside this transcript. */
  open: boolean
  onOpen: (id: SessionId) => void
}

/**
 * A subagent in its parent's transcript, as T3 Code shows one: an avatar with
 * a status dot, its task, and its result or status. Clicking opens its
 * session beside the parent.
 */
export function SubagentRow({
  entry,
  sessionId,
  open,
  onOpen,
}: SubagentRowProps) {
  const status = subagentStatus[entry.status]
  const summary = subagentSummary(entry.detail)
  const failed = entry.status === "failed"

  return (
    <button
      type="button"
      aria-label={`Open subagent: ${entry.title}`}
      aria-description={status.label}
      aria-pressed={open}
      onClick={() => onOpen(sessionId)}
      className={cn(
        "group/subagent flex w-full min-w-0 cursor-pointer items-center gap-2.5 border px-2 py-1.5 text-left transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:outline-none focus-visible:ring-inset",
        open && "bg-accent"
      )}
    >
      <span
        aria-hidden
        className="relative inline-flex size-6 shrink-0 items-center justify-center rounded-full border bg-muted"
      >
        <Bot className="size-3.5 text-muted-foreground" />
        <span
          className={cn(
            "absolute -right-px -bottom-px size-2 rounded-full ring-2 ring-background",
            status.dotClass,
            entry.status === "running" && "animate-pulse"
          )}
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-medium">
          {entry.title}
        </span>
        <span
          className={cn(
            "block truncate text-xs",
            failed ? "text-destructive" : "text-muted-foreground"
          )}
        >
          {summary ?? status.label}
        </span>
      </span>
      {summary !== null && entry.status !== "done" ? (
        <span
          className={cn(
            "shrink-0 text-xs",
            failed ? "text-destructive" : "text-muted-foreground"
          )}
        >
          {status.label}
        </span>
      ) : null}
      <ChevronRight
        aria-hidden
        className="size-3.5 shrink-0 text-muted-foreground/60 transition-colors group-hover/subagent:text-foreground"
      />
    </button>
  )
}
