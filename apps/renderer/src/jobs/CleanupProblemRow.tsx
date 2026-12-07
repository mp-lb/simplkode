import type { CleanupProblem } from "@mp-lb/simplkode-app"

/** One worktree a chat's cleanup couldn't remove: its repo, where it is, and why. */
export function CleanupProblemRow({
  problem,
  slug,
}: {
  problem: CleanupProblem
  /** Its repo's slug, or null if the repo is gone. */
  slug: string | null
}) {
  return (
    <li className="flex min-w-0 flex-col">
      <span className="font-medium">{slug ?? "Unknown repo"}</span>
      <span className="truncate text-muted-foreground" title={problem.path}>
        {problem.path}
      </span>
      <span className="text-destructive">{problem.message}</span>
    </li>
  )
}
