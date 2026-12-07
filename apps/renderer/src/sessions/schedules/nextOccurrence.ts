import type { DraftSchedule } from "@mp-lb/simplkode-app"
import { atTime } from "./atTime"

const HOUR = 60 * 60 * 1000

const daysIn = (year: number, month: number) =>
  new Date(year, month + 1, 0).getDate()

/**
 * The schedule's first time after `after`, on the local clock. An interval
 * counts from `after` itself; a monthly day past a month's end falls on its
 * last day.
 */
export function nextOccurrence(schedule: DraftSchedule, after: Date): Date {
  switch (schedule.type) {
    case "interval":
      return new Date(
        after.getTime() +
          schedule.every * HOUR * (schedule.unit === "days" ? 24 : 1)
      )

    case "weekly": {
      // Today's time may still be ahead, and a week on is always a pick.
      for (let offset = 0; ; offset++) {
        const at = atTime(
          after.getFullYear(),
          after.getMonth(),
          after.getDate() + offset,
          schedule.time
        )

        if (at > after && schedule.days.includes(at.getDay())) return at
      }
    }

    case "monthly": {
      for (let offset = 0; ; offset++) {
        const year = after.getFullYear()
        const month = after.getMonth() + offset
        const day = Math.min(schedule.day, daysIn(year, month))
        const at = atTime(year, month, day, schedule.time)
        if (at > after) return at
      }
    }
  }
}
