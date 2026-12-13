import type { ReactNode } from "react"
import type { SessionLockClaim } from "../../locks/SessionLockClaim"
import type { RowRepo } from "./RowRepo"
import { RowLabels } from "./RowLabels"

/**
 * A sidebar row's title, with anything marking it (such as its unread dot)
 * on the title's line, and its repos, tags and locks on a line beneath, flush left
 * (`RowLabels`). Rows with a background wait also show its description.
 */
export function RowTitle({
  title,
  leading,
  waitReasons,
  repos,
  tags,
  locks = [],
}: {
  title: string
  leading?: ReactNode
  waitReasons?: readonly string[] | undefined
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
      {waitReasons?.length ? (
        <span
          className="truncate text-xs text-muted-foreground"
          title={waitReasons.join("\n")}
        >
          {waitReasons.join(" · ")}
        </span>
      ) : null}
      {repos.length > 0 || tags.length > 0 || locks.length > 0 ? (
        <RowLabels repos={repos} tags={tags} locks={locks} />
      ) : null}
    </span>
  )
}
