import { cn } from "@/lib/utils"
import { claimTitle } from "../../locks/claimTitle"
import { LockClaimIcon } from "../../locks/LockClaimIcon"
import { lockTone } from "../../locks/lockTone"
import type { SessionLockClaim } from "../../locks/SessionLockClaim"

/** A lock a sidebar row's chat holds or waits for, on its labels line. */
export function RowLockLabel({ claim }: { claim: SessionLockClaim }) {
  return (
    <span
      title={claimTitle(claim)}
      className={cn("inline-flex shrink-0 items-center gap-0.5", lockTone.text)}
    >
      <LockClaimIcon claim={claim} className="size-3.5! opacity-70" />
      {claim.lock.name}
    </span>
  )
}
