import type { DraftSchedule } from "@mp-lb/simplcode-app"

/** A schedule of another kind, keeping its time of day where both have one. */
export function switchKind(
  schedule: DraftSchedule,
  type: DraftSchedule["type"],
  now: Date
): DraftSchedule {
  if (schedule.type === type) return schedule
  const time = schedule.type === "interval" ? "09:00" : schedule.time

  switch (type) {
    case "weekly":
      return { type, days: [now.getDay()], time }
    case "monthly":
      return { type, day: now.getDate(), time }
    case "interval":
      return { type, every: 1, unit: "days" }
  }
}
