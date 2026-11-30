import { useEffect, useState } from "react"

// setTimeout fires at once for delays past this.
const MAX_DELAY = 2 ** 31 - 1

// Wakes a little late, so the change has surely happened by then.
const MARGIN = 250

/**
 * The current time, refreshed when the next change that `nextChangeAt`
 * reports for it comes, so anything that depends on the time (such as which
 * sessions are snoozed) updates on time.
 */
export function useNow(nextChangeAt: (now: number) => number | null): number {
  const [now, setNow] = useState(() => Date.now())
  const wakeAt = nextChangeAt(now)

  useEffect(() => {
    if (wakeAt === null) return

    const timer = setTimeout(
      () => setNow(Date.now()),
      Math.min(Math.max(wakeAt - Date.now(), 0) + MARGIN, MAX_DELAY)
    )

    return () => clearTimeout(timer)
  }, [wakeAt])

  return now
}
