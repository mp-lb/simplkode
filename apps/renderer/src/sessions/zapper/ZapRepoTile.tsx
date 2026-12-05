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
import { RepoIcon } from "../repos/RepoIcon"
import { ZapTasksMenu } from "./ZapTasksMenu"
import { zapSummary } from "./zapSummary"

const iconButton =
  "grid size-6 shrink-0 place-items-center text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-ring"

/**
 * One repo's Zapper tile inside the chat dropdown: repo name on top, then
 * status dot + summary, start/stop toggle, tasks menu, links menu, and More.
 */
export function ZapRepoTile({
  overview,
  busy,
  error,
  isTaskRunning,
  onToggle,
  onSelectTask,
  onOpenLink,
  onMore,
}: {
  overview: ZapperRepoOverview
  busy: boolean
  error: string | null
  isTaskRunning: (taskName: string) => boolean
  onToggle: () => void
  onSelectTask: (task: ZapperTask) => void
  onOpenLink: (link: ZapperLink) => void
  onMore: () => void
}) {
  const summary = zapSummary(overview)

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1.5 px-0.5 text-xs font-medium">
        <RepoIcon
          worktree={overview.worktree}
          className="size-3 shrink-0 text-muted-foreground"
        />
        <span className="min-w-0 flex-1 truncate">{overview.slug}</span>
      </div>
      {overview.error ? (
        <div
          className="flex h-9 items-center justify-between gap-2 border border-border bg-card px-2.5 text-xs"
          title={overview.error}
        >
          <span className="truncate text-destructive">Zapper unavailable</span>
          <button
            type="button"
            onClick={onMore}
            className="shrink-0 px-1.5 py-1 text-[10px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            More
          </button>
        </div>
      ) : (
        <div className="flex h-9 w-full items-center gap-0.5 border border-border bg-card p-1">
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
            <span className="truncate text-xs text-muted-foreground tabular-nums">
              {summary.label}
            </span>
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
          <button
            type="button"
            onClick={onMore}
            className="shrink-0 px-1.5 py-1 text-[10px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            More
          </button>
        </div>
      )}
      {error ? (
        <p role="alert" className="px-0.5 text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}
