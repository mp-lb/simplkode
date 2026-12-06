import { Hash } from "lucide-react"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { RepoIcon } from "../repos/RepoIcon"
import { repoTone } from "../repos/repoTone"
import type { RowRepo } from "./RowRepo"

/**
 * A sidebar row's title, with anything marking it (such as its unread dot)
 * on the title's line, and its repos and tags on a line beneath, flush left.
 * The rows are a fixed height either way, so labelling a chat doesn't move
 * the rows below it.
 */
export function RowTitle({
  title,
  leading,
  repos,
  tags,
}: {
  title: string
  leading?: ReactNode
  repos: readonly RowRepo[]
  tags: readonly string[]
}) {
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="flex min-w-0 items-center gap-1.5">
        {leading}
        <span className="truncate text-sm font-medium">{title}</span>
      </span>
      {repos.length > 0 || tags.length > 0 ? (
        <span className="flex min-w-0 items-center gap-2 overflow-hidden text-[13px] whitespace-nowrap text-muted-foreground">
          {repos.map((repo) => (
            <span
              key={repo.slug}
              className={cn(
                "inline-flex items-center gap-0.5",
                repoTone(repo.worktree).text
              )}
            >
              <RepoIcon
                worktree={repo.worktree}
                className="size-3.5! opacity-70"
              />
              {repo.slug}
            </span>
          ))}
          {tags.map((tag) => (
            <span key={tag} className="inline-flex items-center gap-0.5">
              <Hash className="size-3.5! text-muted-foreground/60" />
              {tag}
            </span>
          ))}
        </span>
      ) : null}
    </span>
  )
}
