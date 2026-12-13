import type { LockClaim } from "@mp-lb/simplkode-app"
import type { ReactNode } from "react"
import { formatAgo } from "../jobCenter/formatAgo"

/**
 * A chat holding a lock or waiting for it: its name (opening it), what it
 * wants the lock for, since when, and the actions beside it.
 */
export function LockClaimRow({
  claim,
  title,
  now,
  onOpen,
  children,
}: {
  claim: LockClaim
  title: string
  now: number
  onOpen: (() => void) | null
  children?: ReactNode
}) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <div className="min-w-0 flex-1">
        {onOpen ? (
          <button
            type="button"
            className="block max-w-full truncate text-left font-medium hover:underline"
            onClick={onOpen}
          >
            {title}
          </button>
        ) : (
          <span className="block truncate font-medium">{title}</span>
        )}
        <span className="block truncate text-muted-foreground">
          {claim.note === "" ? "" : `${claim.note} · `}
          {formatAgo(new Date(claim.since).getTime(), now)}
        </span>
      </div>
      {children}
    </div>
  )
}
