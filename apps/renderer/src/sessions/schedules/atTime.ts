import type { TimeOfDay } from "@mp-lb/simplkode-app"

/** The local date `year`-`month`-`day` at `time` on the local clock. */
export function atTime(
  year: number,
  month: number,
  day: number,
  time: TimeOfDay
): Date {
  const [hours, minutes] = time.split(":").map(Number)
  return new Date(year, month, day, hours, minutes)
}
