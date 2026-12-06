import type {
  ZapperLink,
  ZapperRepoOverview,
  ZapperTask,
} from "@mp-lb/simplcode-app"
import { cn } from "@/lib/utils"
import { RepoIcon } from "../repos/RepoIcon"
import { repoTone } from "../repos/repoTone"
import { ZapRepoBar } from "./ZapRepoBar"

/**
 * One repo's Zapper tile inside the chat dropdown: repo name on top, then its
 * boxed controls bar, then any error from the last action.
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
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1.5 px-0.5 text-xs font-medium">
        <RepoIcon
          worktree={overview.worktree}
          className={cn("size-3 shrink-0", repoTone(overview.worktree).text)}
        />
        <span className="min-w-0 flex-1 truncate">{overview.slug}</span>
      </div>
      <ZapRepoBar
        overview={overview}
        boxed
        busy={busy}
        isTaskRunning={isTaskRunning}
        onToggle={onToggle}
        onSelectTask={onSelectTask}
        onOpenLink={onOpenLink}
        onMore={onMore}
      />
      {error ? (
        <p role="alert" className="px-0.5 text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}
