import type { GitRepoStatus } from "@mp-lb/simplkode-app"
import { cn } from "@/lib/utils"

const tones = {
  synced: {
    dot: "bg-emerald-500",
    text: "text-emerald-600 dark:text-emerald-400",
  },
  unsynced: { dot: "bg-amber-500", text: "text-amber-600 dark:text-amber-400" },
  dirty: { dot: "bg-rose-500", text: "text-rose-600 dark:text-rose-400" },
}

/**
 * A repo's state at a glance, as a traffic light: green when it's clean and
 * in step with its upstream, amber when it's clean but isn't (ahead, behind
 * or not published), red when it has changes to commit.
 */
export function GitRowSummary({ status }: { status: GitRepoStatus }) {
  if (status.error)
    return <span className="text-xs text-destructive">couldn't read</span>

  const count = status.changes.length
  const inStep = status.upstream && !status.ahead && !status.behind
  const tone = count ? "dirty" : inStep ? "synced" : "unsynced"

  const text = count
    ? `${count} ${count === 1 ? "change" : "changes"}`
    : inStep
      ? "synced"
      : [
          status.ahead ? `↑${status.ahead}` : null,
          status.behind ? `↓${status.behind}` : null,
          status.upstream || status.branch === null ? null : "unpublished",
        ]
          .filter(Boolean)
          .join(" ") || "detached"

  return (
    <span
      className={cn(
        "flex items-center gap-1.5 font-mono text-xs",
        tones[tone].text
      )}
    >
      <span className={cn("size-1.5 rounded-full", tones[tone].dot)} />
      {text}
    </span>
  )
}
