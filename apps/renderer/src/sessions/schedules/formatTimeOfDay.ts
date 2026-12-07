import type { TimeOfDay } from "@mp-lb/simplkode-app"
import { atTime } from "./atTime"

/** A time of day as the user's clock shows it, such as "9:00 AM". */
export function formatTimeOfDay(time: TimeOfDay): string {
  return atTime(2023, 0, 1, time).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  })
}
