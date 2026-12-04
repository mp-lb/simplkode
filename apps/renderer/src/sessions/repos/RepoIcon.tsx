import { Folder, Folders } from "lucide-react"

/**
 * A repo's icon: one folder for its checkout, stacked folders for a
 * worktree, a copy of it.
 */
export function RepoIcon({
  worktree,
  className,
}: {
  worktree: boolean
  className?: string | undefined
}) {
  return worktree ? (
    <Folders className={className} />
  ) : (
    <Folder className={className} />
  )
}
