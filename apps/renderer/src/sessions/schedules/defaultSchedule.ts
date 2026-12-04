import type { DraftSchedule, Weekday } from "@mp-lb/simplcode-app"

/** Where the schedule editor starts: weekly, on today's weekday, at 9:00. */
export function defaultSchedule(now: Date): DraftSchedule {
  return { type: "weekly", days: [now.getDay() as Weekday], time: "09:00" }
}
