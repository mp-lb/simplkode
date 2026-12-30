import { useEffect, useState } from "react"

// Timers stop while the computer sleeps, so a long one would run late by
// that much. Checking the clock this often catches up soon after.
const CHECK_EVERY = 15_000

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

    let timer: ReturnType<typeof setTimeout>

    const wait = () => {
      const left = Math.max(wakeAt - Date.now(), 0) + MARGIN
      timer = setTimeout(check, Math.min(left, CHECK_EVERY))
    }

    const check = () => {
      if (Date.now() >= wakeAt) setNow(Date.now())
      else wait()
    }

    wait()

    return () => clearTimeout(timer)
  }, [wakeAt])

  return now
}
