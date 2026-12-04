import type { Weekday } from "@mp-lb/simplcode-app"

// 2023-01-01 was a Sunday, so its week's days line up with `Date.getDay()`.
const sunday = new Date(2023, 0, 1)

/** A weekday's name in the user's language, short ("Mon") or long ("Monday"). */
export function weekdayName(day: Weekday, width: "short" | "long"): string {
  return new Date(
    sunday.getFullYear(),
    sunday.getMonth(),
    sunday.getDate() + day
  ).toLocaleDateString(undefined, { weekday: width })
}
