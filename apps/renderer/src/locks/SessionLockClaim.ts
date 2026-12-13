import type { Lock } from "@mp-lb/simplkode-app"

/** A lock a session holds (`place` null) or waits for (`place` 1 is next). */
export type SessionLockClaim = {
  readonly lock: Lock
  readonly place: number | null
}
