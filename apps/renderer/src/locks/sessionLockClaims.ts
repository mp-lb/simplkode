import type { Lock } from "@mp-lb/simplkode-app"
import type { SessionId } from "@mp-lb/simplkode-sessions"
import type { SessionLockClaim } from "./SessionLockClaim"

/** The locks a session holds or waits for, those it holds first. */
export function sessionLockClaims(
  locks: ReadonlyArray<Lock>,
  id: SessionId
): ReadonlyArray<SessionLockClaim> {
  const held = locks.flatMap((lock) =>
    lock.holder?.sessionId === id ? [{ lock, place: null }] : []
  )

  const queued = locks.flatMap((lock) => {
    const index = lock.queue.findIndex((claim) => claim.sessionId === id)
    return index === -1 ? [] : [{ lock, place: index + 1 }]
  })

  return [...held, ...queued]
}
