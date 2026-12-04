import type { Weekday } from "@mp-lb/simplcode-app"
import { Button } from "@/components/ui/button"
import { weekdayName } from "./weekdayName"

// Monday first, as a week reads.
const WEEK: ReadonlyArray<Weekday> = [1, 2, 3, 4, 5, 6, 0]

/** The days of the week to check off, as in an alarm clock. At least one stays checked. */
export function WeekdayPicker({
  days,
  onChange,
}: {
  days: ReadonlyArray<Weekday>
  onChange: (days: ReadonlyArray<Weekday>) => void
}) {
  const toggle = (day: Weekday) => {
    const next = days.includes(day)
      ? days.filter((other) => other !== day)
      : [...days, day]

    if (next.length > 0) onChange(next)
  }

  return (
    <div role="group" aria-label="Days" className="flex gap-1">
      {WEEK.map((day) => (
        <Button
          key={day}
          type="button"
          size="icon-sm"
          aria-label={weekdayName(day, "long")}
          aria-pressed={days.includes(day)}
          variant={days.includes(day) ? "secondary" : "ghost"}
          onClick={() => toggle(day)}
        >
          {weekdayName(day, "short").slice(0, 2)}
        </Button>
      ))}
    </div>
  )
}
