import { X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { suggestedChip } from "../draftSetup/suggestedChip"
import { RepoIcon } from "./RepoIcon"
import { repoTone } from "./repoTone"

/**
 * A repo a chat works on, with its icon for a worktree or its checkout
 * (RepoIcon) and its colour (repoTone), and a × to remove it when
 * `onRemove` is given. Greyed while it's only the organizer's suggestion.
 */
export function RepoChip({
  slug,
  emoji = "",
  worktree,
  suggested = false,
  title,
  className,
  onRemove,
}: {
  slug: string
  /** Shown before its slug; empty for none. */
  emoji?: string
  worktree: boolean
  suggested?: boolean
  /** Its tooltip; by default, whether it'll be in a new worktree or the checkout. */
  title?: string
  className?: string
  onRemove?: () => void
}) {
  return (
    <Badge
      variant="secondary"
      className={cn(
        onRemove && "pr-0.5",
        suggested ? suggestedChip : repoTone(worktree).chip,
        className
      )}
      title={
        title ??
        (worktree ? `${slug}, in a new worktree` : `${slug}, in its checkout`)
      }
    >
      <RepoIcon worktree={worktree} />
      {emoji ? <span>{emoji}</span> : null}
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
