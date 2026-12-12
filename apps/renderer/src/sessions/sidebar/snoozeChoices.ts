import { morningAfter } from "./morningAfter"

/** A choice in the snooze menu, and when it ends from `now`. */
type SnoozeChoice = {
  readonly label: string
  readonly until: (now: Date) => Date
}

const minutesFrom = (minutes: number) => (now: Date) =>
  new Date(now.getTime() + minutes * 60 * 1000)

const hoursFrom = (hours: number) => minutesFrom(hours * 60)

const mornings = (days: number) => (now: Date) => morningAfter(now, days)

/** The same date next month, at 9:00. */
const monthFrom = (now: Date) => {
  const at = new Date(now)
  at.setMonth(at.getMonth() + 1)
  return morningAfter(at, 0)
}

/**
 * The snooze menu's choices: three quick ones at the top, and `lengths` for
 * the "More" submenu, roughly doubling from 20 minutes to a month. Lengths of
 * a day or more end at 9:00. Times are worked out in the user's time zone;
 * the app stores only when the snooze ends, in UTC.
 */
export const snoozeChoices: {
  readonly quick: ReadonlyArray<SnoozeChoice>
  readonly lengths: ReadonlyArray<SnoozeChoice>
} = {
  quick: [
    { label: "20 minutes", until: minutesFrom(20) },
    { label: "1 hour", until: hoursFrom(1) },
    { label: "Tomorrow", until: mornings(1) },
  ],
  lengths: [
    { label: "20 minutes", until: minutesFrom(20) },
    { label: "1 hour", until: hoursFrom(1) },
    { label: "2 hours", until: hoursFrom(2) },
    { label: "3 hours", until: hoursFrom(3) },
    { label: "6 hours", until: hoursFrom(6) },
    { label: "12 hours", until: hoursFrom(12) },
    { label: "Tomorrow", until: mornings(1) },
    { label: "2 days", until: mornings(2) },
    { label: "3 days", until: mornings(3) },
    { label: "5 days", until: mornings(5) },
    { label: "1 week", until: mornings(7) },
    { label: "2 weeks", until: mornings(14) },
    { label: "1 month", until: monthFrom },
  ],
}
