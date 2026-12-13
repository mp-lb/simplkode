import { AlarmClock } from "lucide-react"
import { formatWake } from "../sidebar/formatWake"
import type { PendingWait } from "./PendingWait"

/**
 * What the agent waits on while its turn is over, so it's plain whether
 * anything will wake it: each timer with when it ends, and any other work.
 */
export function WaitingOnStrip({
  waits,
}: {
  waits: ReadonlyArray<PendingWait>
}) {
  if (waits.length === 0) return null
  const now = new Date()

  return (
    <ul className="flex flex-col gap-0.5 px-1 text-xs text-muted-foreground">
      {waits.map((wait) => (
        <li key={wait.id} className="flex min-w-0 items-center gap-1.5">
          <AlarmClock aria-hidden className="size-3.5 shrink-0" />
          <span className="shrink-0">
            {wait.wakesAt === null
              ? "Waiting on"
              : `Wakes at ${formatWake(new Date(wait.wakesAt).toISOString(), now)}:`}
          </span>
          <code className="min-w-0 truncate font-mono">{wait.label}</code>
        </li>
      ))}
    </ul>
  )
}
