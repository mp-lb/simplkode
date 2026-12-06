import type { GitRepoResult } from "@mp-lb/simplcode-app"
import {
  Check,
  ChevronDown,
  ChevronRight,
  GitCommitHorizontal,
  RefreshCw,
} from "lucide-react"
import { cn } from "@/lib/utils"
import type { GitEntry } from "./GitEntry"
import { GitRepoDetails } from "./GitRepoDetails"
import { GitRowButton } from "./GitRowButton"
import { GitRowSummary } from "./GitRowSummary"
import { resultProblem } from "./resultProblem"
import { useResultFlash } from "./useResultFlash"
import { rowAction } from "./rowAction"

const actionLabels = { commit: "Commit", sync: "Sync", publish: "Publish" }

const rowClass = (selected: boolean) =>
  cn(
    "relative flex min-h-8 items-center gap-2 px-2",
    selected ? "bg-muted" : "hover:bg-muted/50"
  )

/**
 * A row's hitbox: an invisible button filling the row under its content, so
 * a click anywhere on it lands here, without nesting buttons. The row's own
 * controls sit above it (they're `relative`, later in the row).
 */
function RowHitbox({
  label,
  expanded,
  onClick,
}: {
  label: string
  expanded?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      aria-expanded={expanded}
      className="absolute inset-0 cursor-default"
      onClick={onClick}
    />
  )
}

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
  // Called before the bulk rows return, as hooks must run every render.
  const flash = useResultFlash(result)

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
        <div className={rowClass(selected)}>
          <RowHitbox label={`Select ${label}`} onClick={onSelect} />
          <Icon className="size-4 shrink-0 text-muted-foreground" />
          <span
            className={cn("flex-1", !entry.enabled && "text-muted-foreground")}
          >
            {label}
          </span>
          {!entry.enabled ? (
            <span className="text-xs text-muted-foreground">
              Commit changes first
            </span>
          ) : null}
          <span className="relative">
            <GitRowButton
              label={label}
              busy={busy}
              selected={selected}
              disabled={!entry.enabled}
              onClick={onRun}
            />
          </span>
        </div>
      </li>
    )
  }

  const { status } = entry
  const action = rowAction(status)
  const problem = resultProblem(result)
  const Chevron = open ? ChevronDown : ChevronRight

  return (
    <li id={id} role="option" aria-selected={selected}>
      <div className={rowClass(selected)}>
        <RowHitbox
          label={open ? "Hide details" : "Show details"}
          expanded={open}
          onClick={() => {
            onSelect()
            onToggle()
          }}
        />
        <Chevron className="size-4 shrink-0 text-muted-foreground" />
        <span className="flex min-w-0 flex-1 items-baseline gap-2">
          <span className="truncate font-medium">{status.slug}</span>
          {status.branch ? (
            <span className="truncate font-mono text-xs text-muted-foreground">
              {status.branch}
            </span>
          ) : null}
        </span>
        {/* The state and action aren't part of the hitbox: clicks there would read as acting on them. */}
        <span className="relative flex shrink-0 items-center gap-3">
          {problem ? (
            <span className="text-xs text-destructive">{problem}</span>
          ) : null}
          {flash ? (
            <span className="flex animate-in items-center gap-1 font-mono text-xs text-emerald-600 fade-in dark:text-emerald-400">
              <Check className="size-3.5" />
              {flash}
            </span>
          ) : (
            <GitRowSummary status={status} />
          )}
          {action ? (
            <GitRowButton
              label={actionLabels[action]}
              busy={busy}
              selected={selected}
              onClick={onRun}
            />
          ) : null}
        </span>
      </div>
      {open ? <GitRepoDetails status={status} result={result} /> : null}
    </li>
  )
}
