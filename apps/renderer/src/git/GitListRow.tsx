import type { GitRepoResult } from "@mp-lb/simplcode-app"
import {
  ChevronDown,
  ChevronRight,
  GitCommitHorizontal,
  RefreshCw,
} from "lucide-react"
import { cn } from "@/lib/utils"
import type { GitEntry } from "./GitEntry"
import { GitRepoDetails } from "./GitRepoDetails"
import { GitRowButton } from "./GitRowButton"
import { resultLabel } from "./resultLabel"
import { rowAction } from "./rowAction"
import { rowSummary } from "./rowSummary"

const actionLabels = { commit: "Commit", sync: "Sync", publish: "Publish" }

/** One row of the git list: a bulk action, or a repo with its state, action and (open) details. */
export function GitListRow({
  id,
  entry,
  selected,
  open,
  busy,
  result,
  onSelect,
  onToggle,
  onRun,
}: {
  id: string
  entry: GitEntry
  selected: boolean
  open: boolean
  busy: boolean
  result: GitRepoResult | null
  onSelect: () => void
  onToggle: () => void
  onRun: () => void
}) {
  const rowClass = cn(
    "flex min-h-8 cursor-default items-center gap-2 px-2",
    selected && "bg-muted"
  )

  if (entry.kind !== "repo") {
    const Icon = entry.kind === "commitAll" ? GitCommitHorizontal : RefreshCw
    const label = entry.kind === "commitAll" ? "Commit all" : "Sync all"

    return (
      <li
        id={id}
        role="option"
        aria-selected={selected}
        aria-disabled={!entry.enabled}
      >
        <div className={rowClass} onClick={onSelect}>
          <Icon className="size-4 shrink-0 text-muted-foreground" />
          <span
            className={cn("flex-1", !entry.enabled && "text-muted-foreground")}
          >
            {label}
          </span>
          {!entry.enabled ? (
            <span className="text-muted-foreground">Commit changes first</span>
          ) : null}
          <GitRowButton
            label={label}
            busy={busy}
            selected={selected}
            disabled={!entry.enabled}
            onClick={onRun}
          />
        </div>
      </li>
    )
  }

  const { status } = entry
  const action = rowAction(status)
  const last = result ? resultLabel(result.status) : null
  const Chevron = open ? ChevronDown : ChevronRight

  return (
    <li id={id} role="option" aria-selected={selected} aria-expanded={open}>
      <div className={rowClass} onClick={onSelect} onDoubleClick={onToggle}>
        <button
          type="button"
          tabIndex={-1}
          aria-label={open ? "Hide details" : "Show details"}
          className="shrink-0 text-muted-foreground"
          onClick={(event) => {
            event.stopPropagation()
            onSelect()
            onToggle()
          }}
        >
          <Chevron className="size-4" />
        </button>
        <span className="flex min-w-0 flex-1 items-baseline gap-2">
          <span className="truncate font-medium">{status.slug}</span>
          {status.branch ? (
            <span className="truncate font-mono text-muted-foreground">
              {status.branch}
            </span>
          ) : null}
        </span>
        {last ? (
          <span
            className={cn(
              "shrink-0",
              last.bad ? "text-destructive" : "text-muted-foreground"
            )}
          >
            {last.text}
          </span>
        ) : null}
        <span
          className={cn(
            "shrink-0",
            status.error
              ? "text-destructive"
              : status.changes.length
                ? "text-foreground"
                : "text-muted-foreground"
          )}
        >
          {rowSummary(status)}
        </span>
        {action ? (
          <GitRowButton
            label={actionLabels[action]}
            busy={busy}
            selected={selected}
            onClick={onRun}
          />
        ) : null}
      </div>
      {open ? <GitRepoDetails status={status} result={result} /> : null}
    </li>
  )
}
