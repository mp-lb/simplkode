import { cn } from "@/lib/utils"
import { RepoIcon } from "../repos/RepoIcon"
import { repoTone } from "../repos/repoTone"
import type { RowRepo } from "./RowRepo"

/** One of a sidebar row's repos, on its labels line. */
export function RowRepoLabel({ repo }: { repo: RowRepo }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5",
        repoTone(repo.worktree).text
      )}
    >
      <RepoIcon worktree={repo.worktree} className="size-3.5! opacity-70" />
      {repo.slug}
    </span>
  )
}
