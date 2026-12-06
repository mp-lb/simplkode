import { Hash } from "lucide-react"
import { RepoIcon } from "../repos/RepoIcon"

/**
 * A filter tag's icon: a folder for a repo's slug, which counts as a tag,
 * and a hash for a tag of the user's, as their chips show elsewhere.
 */
export function TagIcon({
  repo,
  tinted = true,
  className,
}: {
  repo: boolean
  tinted?: boolean
  className?: string
}) {
  return repo ? (
    <RepoIcon worktree={false} tinted={tinted} className={className} />
  ) : (
    <Hash className={className} />
  )
}
