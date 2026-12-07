import type { DraftSchedule } from "@mp-lb/simplkode-app"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { describeSchedule } from "./describeSchedule"
import { Segmented } from "./Segmented"
import { switchKind } from "./switchKind"
import { WeekdayPicker } from "./WeekdayPicker"

const KINDS = [
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "interval", label: "Interval" },
] as const

const UNITS = [
  { value: "hours", label: "Hours" },
  { value: "days", label: "Days" },
] as const

// A whole number at least `min` (and at most `max`), or null while it isn't one.
const wholeNumber = (text: string, min: number, max: number) => {
  const value = Number(text)
  return Number.isInteger(value) && value >= min && value <= max ? value : null
}

/**
 * Picks when a draft comes back: on days of the week, a day of the month,
 * or every so many hours or days. Saving schedules it; removing makes it a
 * one-off again.
 */
export function ScheduleEditor({
  initial,
  scheduled,
  onSave,
  onRemove,
}: {
  initial: DraftSchedule
  /** Whether the draft is already scheduled, so it can be removed. */
  scheduled: boolean
  onSave: (schedule: DraftSchedule) => void
  onRemove: () => void
}) {
  const [schedule, setSchedule] = useState(initial)

  // Typed numbers, kept as text so they can be cleared while typing.
  const [every, setEvery] = useState(
    initial.type === "interval" ? String(initial.every) : "1"
  )

  const [day, setDay] = useState(
    initial.type === "monthly" ? String(initial.day) : "1"
  )

  const result: DraftSchedule | null =
    schedule.type === "interval"
      ? (() => {
          const value = wholeNumber(every, 1, 999)
          return value === null ? null : { ...schedule, every: value }
        })()
      : schedule.type === "monthly"
        ? (() => {
            const value = wholeNumber(day, 1, 31)
            return value === null ? null : { ...schedule, day: value }
          })()
        : schedule

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        if (result) onSave(result)
      }}
    >
      <Segmented
        label="Repeats"
        options={KINDS}
        value={schedule.type}
        onChange={(type) => setSchedule(switchKind(schedule, type, new Date()))}
      />
      {schedule.type === "weekly" ? (
        <WeekdayPicker
          days={schedule.days}
          onChange={(days) => setSchedule({ ...schedule, days })}
        />
      ) : null}
      {schedule.type === "monthly" ? (
        <label className="flex items-center gap-2">
          <span className="text-muted-foreground">Day</span>
          <Input
            type="number"
            min={1}
            max={31}
            value={day}
            onChange={(event) => setDay(event.target.value)}
            className="w-16"
          />
          <span className="text-muted-foreground">of the month</span>
        </label>
      ) : null}
      {schedule.type === "interval" ? (
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Every</span>
          <Input
            type="number"
            min={1}
            aria-label="How many"
            value={every}
            onChange={(event) => setEvery(event.target.value)}
            className="w-16"
          />
          <Segmented
            label="Unit"
            options={UNITS}
            value={schedule.unit}
            onChange={(unit) => setSchedule({ ...schedule, unit })}
          />
        </div>
      ) : (
        <label className="flex items-center gap-2">
          <span className="text-muted-foreground">At</span>
          <Input
            type="time"
            required
            value={schedule.time}
            onChange={(event) =>
              event.target.value &&
              setSchedule({ ...schedule, time: event.target.value })
            }
            className="w-28"
          />
        </label>
      )}
      <p className="text-muted-foreground">
        {result ? describeSchedule(result) : "Pick a valid schedule"}
      </p>
      <div className="flex justify-between gap-2">
        {scheduled ? (
          <Button type="button" variant="ghost" size="sm" onClick={onRemove}>
            Remove schedule
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" size="sm" disabled={!result}>
          {scheduled ? "Save" : "Schedule"}
        </Button>
      </div>
    </form>
  )
}
