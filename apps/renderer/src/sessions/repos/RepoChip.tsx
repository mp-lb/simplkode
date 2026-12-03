import { X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { RepoIcon } from "./RepoIcon"

/**
 * A repo a chat works on, with its icon for a worktree or its checkout (RepoIcon),
 * and a × to remove it when `onRemove` is given.
 */
export function RepoChip({
  slug,
  worktree,
  title,
  onRemove,
}: {
  slug: string
  worktree: boolean
  /** Its tooltip; by default, whether it'll be in a new worktree or the checkout. */
  title?: string
  onRemove?: () => void
}) {
  return (
    <Badge
      variant="secondary"
      className={onRemove ? "pr-0.5" : undefined}
      title={
        title ??
        (worktree ? `${slug}, in a new worktree` : `${slug}, in its checkout`)
      }
    >
      <RepoIcon worktree={worktree} />
      {slug}
      {onRemove ? (
        <button
          type="button"
          aria-label={`Remove ${slug}`}
          className="flex items-center opacity-60 hover:opacity-100"
          onClick={onRemove}
        >
          <X />
        </button>
      ) : null}
    </Badge>
  )
}
