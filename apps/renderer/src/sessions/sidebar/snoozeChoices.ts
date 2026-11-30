/** A choice in the snooze menu, and when it ends from `now`. */
type SnoozeChoice = {
  readonly label: string
  readonly until: (now: Date) => Date
}

const MORNING_HOUR = 9

const hoursFrom = (hours: number) => (now: Date) =>
  new Date(now.getTime() + hours * 60 * 60 * 1000)

/** `days` days after `now`, at 9:00 in the user's time zone. */
const morningAfter = (now: Date, days: number) => {
  const at = new Date(now)
  at.setDate(at.getDate() + days)
  at.setHours(MORNING_HOUR, 0, 0, 0)
  return at
}

/**
 * The snooze menu's choices. Times are worked out in the user's time zone;
 * the app stores only when the snooze ends, in UTC.
 */
export const snoozeChoices: ReadonlyArray<SnoozeChoice> = [
  { label: "1 hour", until: hoursFrom(1) },
  { label: "3 hours", until: hoursFrom(3) },
  { label: "Tomorrow morning", until: (now) => morningAfter(now, 1) },
  {
    label: "Next week",
    // Monday morning, a week away at most.
    until: (now) => morningAfter(now, (8 - now.getDay()) % 7 || 7),
  },
]
