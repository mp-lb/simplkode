import { useSetAtom } from "jotai"
import { AlarmClock, Hourglass, Lock as LockIcon } from "lucide-react"
import { openLockAtom } from "../../locks/openLockAtom"
import { placeLabel } from "../../locks/placeLabel"
import { formatWake } from "../sidebar/formatWake"
import type { PendingWait } from "./PendingWait"

/**
 * What the agent waits on while its turn is over, so it's plain that
 * something will wake it: its place in line for each lock (which opens the
 * lock's queue), each timer with when it ends, and any other work.
 */
export function WaitingAlert({ waits }: { waits: ReadonlyArray<PendingWait> }) {
  const openLock = useSetAtom(openLockAtom)
  if (waits.length === 0) return null
  const now = new Date()

  return (
    <ul
      role="status"
      className="flex flex-col gap-1.5 border border-warning/50 bg-warning/10 px-3 py-2 text-sm"
    >
      {waits.map((wait) => (
        <li key={wait.id} className="flex min-w-0 items-center gap-2">
          {wait.kind === "lock" ? (
            <>
              <LockIcon aria-hidden className="size-4 shrink-0 text-warning" />
              <span className="min-w-0 truncate">
                Waiting for the <span className="font-medium">{wait.lock}</span>{" "}
                lock, {placeLabel(wait.place)}
              </span>
              <button
                type="button"
                className="ml-auto shrink-0 border border-warning/50 px-2 py-0.5 text-xs hover:bg-warning/20"
                onClick={() => openLock(wait.lock)}
              >
                View queue
              </button>
            </>
          ) : (
            <>
              {wait.wakesAt === null ? (
                <Hourglass
                  aria-hidden
                  className="size-4 shrink-0 text-warning"
                />
              ) : (
                <AlarmClock
                  aria-hidden
                  className="size-4 shrink-0 text-warning"
                />
              )}
              <span className="shrink-0">
                {wait.needsUserAction
                  ? "Waiting for you"
                  : wait.wakesAt === null
                    ? "Waiting on"
                    : `Wakes at ${formatWake(new Date(wait.wakesAt).toISOString(), now)}:`}
              </span>
              <span className="min-w-0 truncate font-mono text-muted-foreground">
                {wait.command}
              </span>
            </>
          )}
        </li>
      ))}
    </ul>
  )
}
