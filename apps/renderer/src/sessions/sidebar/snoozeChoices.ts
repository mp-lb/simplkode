/** A choice in the snooze menu, and when it ends from `now`. */
type SnoozeChoice = {
  readonly label: string
  readonly until: (now: Date) => Date
}

const MORNING_HOUR = 9

const hoursFrom = (hours: number) => (now: Date) =>
  new Date(now.getTime() + hours * 60 * 60 * 1000)

/** `days` days after `now`, at the same time of day. */
const daysFrom = (days: number) => (now: Date) => {
  const at = new Date(now)
  at.setDate(at.getDate() + days)
  return at
}

/** `months` calendar months after `now`, at the same time of day. */
const monthsFrom = (months: number) => (now: Date) => {
  const at = new Date(now)
  at.setMonth(at.getMonth() + months)
  return at
}

/** The day after `now`, at 9:00 in the user's time zone. */
const tomorrowMorning = (now: Date) => {
  const at = daysFrom(1)(now)
  at.setHours(MORNING_HOUR, 0, 0, 0)
  return at
}

/**
 * The snooze menu's choices: two quick ones at the top, and `more` in a
 * submenu, roughly doubling from an hour to a month. Times are worked out in
 * the user's time zone; the app stores only when the snooze ends, in UTC.
 */
export const snoozeChoices: {
  readonly quick: ReadonlyArray<SnoozeChoice>
  readonly more: ReadonlyArray<SnoozeChoice>
} = {
  quick: [
    { label: "1 hour", until: hoursFrom(1) },
    { label: "Tomorrow morning", until: tomorrowMorning },
  ],
  more: [
    { label: "1 hour", until: hoursFrom(1) },
    { label: "2 hours", until: hoursFrom(2) },
    { label: "3 hours", until: hoursFrom(3) },
    { label: "6 hours", until: hoursFrom(6) },
    { label: "12 hours", until: hoursFrom(12) },
    { label: "1 day", until: daysFrom(1) },
    { label: "2 days", until: daysFrom(2) },
    { label: "3 days", until: daysFrom(3) },
    { label: "5 days", until: daysFrom(5) },
    { label: "1 week", until: daysFrom(7) },
    { label: "2 weeks", until: daysFrom(14) },
    { label: "1 month", until: monthsFrom(1) },
  ],
}
