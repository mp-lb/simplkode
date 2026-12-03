import type { SessionId } from "@mp-lb/simplcode-sessions"
import { SessionRepos } from "./repos/SessionRepos"
import { SessionTags } from "./tags/SessionTags"

/**
 * A session's repos and tags as one row of chips, for beside its title:
 * repos first, then tags, evenly spaced, as the sidebar's filter treats
 * them alike. Hidden while it has neither.
 */
export function SessionLabels({ id }: { id: SessionId }) {
  return (
    <ul
      aria-label="Labels"
      className="flex min-w-0 shrink items-center gap-1 overflow-hidden empty:hidden"
    >
      <SessionRepos id={id} />
      <SessionTags id={id} />
    </ul>
  )
}
