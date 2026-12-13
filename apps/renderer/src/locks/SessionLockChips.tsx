import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useSetAtom } from "jotai"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { claimTitle } from "./claimTitle"
import { LockClaimIcon } from "./LockClaimIcon"
import { lockTone } from "./lockTone"
import { openLockAtom } from "./openLockAtom"
import { sessionLockClaims } from "./sessionLockClaims"
import { useLocks } from "./useLocks"

/**
 * A chip for each lock a chat holds (a lock) or waits for (an hourglass),
 * beside its labels and shaped like them; clicking one opens the lock.
 */
export function SessionLockChips({ id }: { id: SessionId }) {
  const claims = sessionLockClaims(useLocks(), id)
  const openLock = useSetAtom(openLockAtom)

  return claims.map((claim) => (
    <button
      key={claim.lock.name}
      type="button"
      title={claimTitle(claim)}
      className="flex shrink-0 cursor-pointer items-center"
      onClick={() => openLock(claim.lock.name)}
    >
      <Badge className={cn(lockTone.chip, "hover:opacity-80")}>
        <LockClaimIcon claim={claim} />
        {claim.lock.name}
      </Badge>
    </button>
  ))
}
