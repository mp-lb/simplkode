import type { Lock } from "@mp-lb/simplkode-app"
import type { SessionId } from "@mp-lb/simplkode-sessions"
import type { PendingWait } from "../sessions/waiting/PendingWait"
import { sessionLockClaims } from "./sessionLockClaims"

/** The locks a chat waits in line for, as waits: it's woken when one is handed to it. */
export function lockWaits(
  locks: ReadonlyArray<Lock>,
  id: SessionId
): ReadonlyArray<PendingWait> {
  return sessionLockClaims(locks, id).flatMap(({ lock, place }) =>
    place === null
      ? []
      : [
          {
            kind: "lock" as const,
            id: `lock:${lock.name}`,
            lock: lock.name,
            place,
          },
        ]
  )
}
