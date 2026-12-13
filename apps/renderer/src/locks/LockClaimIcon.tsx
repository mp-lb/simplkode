import { Hourglass, Lock as LockIcon } from "lucide-react"
import type { SessionLockClaim } from "./SessionLockClaim"

/** A lock for one a chat holds, an hourglass for one it waits in line for. */
export function LockClaimIcon({
  claim,
  className,
}: {
  claim: SessionLockClaim
  className?: string
}) {
  return claim.place === null ? (
    <LockIcon aria-hidden className={className} />
  ) : (
    <Hourglass aria-hidden className={className} />
  )
}
