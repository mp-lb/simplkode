const MORNING_HOUR = 9

/** `days` days after `now`, at 9:00 in the user's time zone. */
export function morningAfter(now: Date, days: number): Date {
  const at = new Date(now)
  at.setDate(at.getDate() + days)
  at.setHours(MORNING_HOUR, 0, 0, 0)
  return at
}
