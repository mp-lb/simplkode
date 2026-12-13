import type { ReactNode } from "react"
import type { SessionLockClaim } from "../../locks/SessionLockClaim"
import type { RowRepo } from "./RowRepo"
import { RowLabels } from "./RowLabels"

/**
 * A sidebar row's title, with anything marking it (such as its unread dot)
 * on the title's line, and its repos, tags and locks on a line beneath, flush left
 * (`RowLabels`). The rows are a fixed height either way, so labelling a
 * chat doesn't move the rows below it.
 */
export function RowTitle({
  title,
  leading,
  repos,
  tags,
  locks = [],
}: {
  title: string
  leading?: ReactNode
  repos: readonly RowRepo[]
  tags: readonly string[]
  locks?: readonly SessionLockClaim[]
}) {
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="flex min-w-0 items-center gap-1.5">
        {leading}
        <span className="truncate text-sm font-medium">{title}</span>
      </span>
      {repos.length > 0 || tags.length > 0 || locks.length > 0 ? (
        <RowLabels repos={repos} tags={tags} locks={locks} />
      ) : null}
    </span>
  )
}
