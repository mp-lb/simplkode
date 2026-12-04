import type { DraftSchedule } from "@mp-lb/simplcode-app"
import { formatTimeOfDay } from "./formatTimeOfDay"
import { ordinal } from "./ordinal"
import { weekdayName } from "./weekdayName"

// Monday first, as a week reads.
const mondayFirst = (day: number) => (day + 6) % 7

/** A schedule in a few words, such as "Mondays and Fridays at 9:00 AM". */
export function describeSchedule(schedule: DraftSchedule): string {
  switch (schedule.type) {
    case "interval": {
      const unit = schedule.unit === "days" ? "day" : "hour"
      return schedule.every === 1
        ? `Every ${unit}`
        : `Every ${schedule.every} ${unit}s`
    }

    case "weekly": {
      const time = formatTimeOfDay(schedule.time)
      if (schedule.days.length === 7) return `Every day at ${time}`

      const days = [...schedule.days]
        .sort((a, b) => mondayFirst(a) - mondayFirst(b))
        .map((day) => `${weekdayName(day, "long")}s`)

      const list =
        days.length === 1
          ? days[0]
          : `${days.slice(0, -1).join(", ")} and ${days.at(-1)}`

      return `${list} at ${time}`
    }

    case "monthly":
      return `The ${ordinal(schedule.day)} of every month at ${formatTimeOfDay(schedule.time)}`
  }
}
