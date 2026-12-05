import type {
  ZapperLink,
  ZapperRepoOverview,
  ZapperTask,
} from "@mp-lb/simplcode-app"
import { Link2, Play, Square } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { ZapTasksMenu } from "./ZapTasksMenu"
import { zapSummary } from "./zapSummary"

const moreButton =
  "shrink-0 px-1.5 py-1 text-[10px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"

/**
 * One repo's Zapper controls: status dot + summary, start/stop toggle, tasks
 * menu, links menu, and More. Boxed inside the dropdown's tiles; bare when it
 * sits straight in the session header, where `error` replaces the summary.
 */
export function ZapRepoBar({
  overview,
  boxed,
  busy,
  error = null,
  isTaskRunning,
  onToggle,
  onSelectTask,
  onOpenLink,
  onMore,
}: {
  overview: ZapperRepoOverview
  boxed: boolean
  busy: boolean
  error?: string | null
  isTaskRunning: (taskName: string) => boolean
  onToggle: () => void
  onSelectTask: (task: ZapperTask) => void
  onOpenLink: (link: ZapperLink) => void
  onMore: () => void
}) {
  const summary = zapSummary(overview)

  const iconButton = cn(
    "grid shrink-0 place-items-center text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40",
    boxed ? "size-6" : "size-7"
  )

  const frame = boxed
    ? "flex h-9 w-full items-center gap-0.5 border border-border bg-card p-1"
    : "flex min-w-0 items-center gap-0.5"

  if (overview.error) {
    return (
      <div
        className={cn(
          frame,
          "justify-between gap-2 text-xs",
          boxed && "px-2.5"
        )}
        title={overview.error}
      >
        <span className="truncate text-destructive">Zapper unavailable</span>
        <button type="button" onClick={onMore} className={moreButton}>
          More
        </button>
      </div>
    )
  }

  return (
    <div className={frame}>
      <div
        className="flex min-w-0 flex-1 items-center gap-2 px-1.5"
        role="status"
        aria-label={`${overview.slug}: ${summary.runningCount} Zapper services running`}
      >
        <span
          aria-hidden="true"
          className={`size-2 shrink-0 rounded-full ${
            summary.runningCount > 0
              ? "bg-emerald-500 shadow-[0_0_6px_#10b981]"
              : summary.pendingCount > 0
                ? "bg-amber-500 shadow-[0_0_6px_#f59e0b]"
                : "bg-muted-foreground/40"
          }`}
        />
        {error ? (
          <span
            role="alert"
            className="truncate text-xs text-destructive"
            title={error}
          >
            {error}
          </span>
        ) : (
          <span className="truncate text-xs text-muted-foreground tabular-nums">
            {summary.label}
          </span>
        )}
      </div>
      <button
        type="button"
        title={summary.active ? "Stop services" : "Start services"}
        aria-label={
          summary.active
            ? `Stop ${overview.slug} Zapper services`
            : `Start ${overview.slug} Zapper services`
        }
        className={iconButton}
        disabled={busy}
        onClick={onToggle}
      >
        {summary.active ? (
          <Square className="size-3 fill-current" />
        ) : (
          <Play className="size-3.5 fill-current" />
        )}
      </button>
      <ZapTasksMenu
        tasks={overview.tasks}
        buttonClassName={iconButton}
        isRunning={isTaskRunning}
        onSelectTask={onSelectTask}
      />
      {overview.links.length > 0 ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                className={iconButton}
                aria-label={`${overview.slug} Zapper links`}
                title="Links"
              />
            }
          >
            <Link2 className="size-3.5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-44">
            {overview.links.map((link, index) => (
              <DropdownMenuItem
                key={`${link.name}-${index}`}
                onClick={() => onOpenLink(link)}
                title={link.url}
              >
                {link.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      <button type="button" onClick={onMore} className={moreButton}>
        More
      </button>
    </div>
  )
}
