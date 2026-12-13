import { placeLabel } from "./placeLabel"
import type { SessionLockClaim } from "./SessionLockClaim"

/** What a chat's claim on a lock means, as a tooltip. */
export function claimTitle({ lock, place }: SessionLockClaim): string {
  return place === null
    ? `Holds the lock ${lock.name}`
    : `Waiting for the lock ${lock.name}, ${placeLabel(place)}`
}
