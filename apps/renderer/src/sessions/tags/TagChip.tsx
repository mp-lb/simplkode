import { Hash, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { suggestedChip } from "../draftSetup/suggestedChip"

/**
 * A tag as a chip with a hash icon, and a × to remove it when `onRemove` is
 * given. Greyed while it's only the organizer's suggestion.
 */
export function TagChip({
  tag,
  suggested = false,
  className,
  onRemove,
}: {
  tag: string
  suggested?: boolean
  className?: string
  onRemove?: () => void
}) {
  return (
    <Badge
      variant="secondary"
      className={cn(
        onRemove && "pr-0.5",
        suggested && suggestedChip,
        className
      )}
    >
      <Hash />
      {tag}
      {onRemove ? (
        <button
          type="button"
          aria-label={`Remove ${tag}`}
          className="flex items-center opacity-60 hover:opacity-100"
          onClick={onRemove}
        >
          <X />
        </button>
      ) : null}
    </Badge>
  )
}
