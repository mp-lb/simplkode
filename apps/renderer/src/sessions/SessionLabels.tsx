import type { SessionId } from "@mp-lb/simplcode-sessions"
import { cn } from "@/lib/utils"
import { SessionRepos } from "./repos/SessionRepos"
import { SessionTags } from "./tags/SessionTags"

/**
 * A session's repos and tags as chips: repos first, then tags, evenly
 * spaced, as the sidebar's filter treats them alike. One row beside the
 * title, or wrapping (`wrap`) where there's room for several. Hidden while
 * it has neither.
 */
export function SessionLabels({
  id,
  wrap = false,
}: {
  id: SessionId
  wrap?: boolean
}) {
  return (
    <ul
      aria-label="Labels"
      className={cn(
        "flex min-w-0 items-center gap-1 empty:hidden",
        wrap ? "flex-wrap" : "shrink overflow-hidden"
      )}
    >
      <SessionRepos id={id} />
      <SessionTags id={id} />
    </ul>
  )
}
