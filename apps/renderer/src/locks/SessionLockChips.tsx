import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useSetAtom } from "jotai"
import { Hourglass, Lock as LockIcon } from "lucide-react"
import { openLockAtom } from "./openLockAtom"
import { placeLabel } from "./placeLabel"
import { sessionLockClaims } from "./sessionLockClaims"
import { useLocks } from "./useLocks"

/**
 * A chip for each lock a chat holds (a lock) or waits for (an hourglass,
 * with its place), beside its labels; clicking one opens the lock.
 */
export function SessionLockChips({ id }: { id: SessionId }) {
  const claims = sessionLockClaims(useLocks(), id)
  const openLock = useSetAtom(openLockAtom)

  return claims.map(({ lock, place }) => (
    <button
      key={lock.name}
      type="button"
      title={
        place === null
          ? `Holds the lock ${lock.name}`
          : `Waiting for the lock ${lock.name}, ${placeLabel(place)}`
      }
      className="inline-flex shrink-0 items-center gap-1 border px-1.5 py-0.5 font-mono text-xs text-muted-foreground hover:bg-muted"
      onClick={() => openLock(lock.name)}
    >
      {place === null ? (
        <LockIcon aria-hidden className="size-3" />
      ) : (
        <Hourglass aria-hidden className="size-3" />
      )}
      {lock.name}
    </button>
  ))
}
