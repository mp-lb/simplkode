/** When a snooze ends, briefly: a time today, else a weekday or date and time. */
export function formatWake(until: string, now: Date): string {
  const at = new Date(until)

  const time = at.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  })

  if (at.toDateString() === now.toDateString()) return time

  const days = (at.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)

  const day = at.toLocaleDateString(
    undefined,
    days < 6 ? { weekday: "short" } : { day: "numeric", month: "short" }
  )

  return `${day} ${time}`
}
