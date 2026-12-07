import type { Draft } from "@mp-lb/simplkode-app"
import { CalendarClock } from "lucide-react"
import { formatWake } from "../sidebar/formatWake"
import { describeSchedule } from "./describeSchedule"
import { dueAt } from "./dueAt"

/**
 * Says a draft is scheduled: when it comes back, and whether it's due now.
 * Edits to it stick, for every time it comes back.
 */
export function ScheduleBanner({
  schedule,
  lastLaunchedAt,
  now,
}: Pick<Draft, "lastLaunchedAt"> & {
  schedule: NonNullable<Draft["schedule"]>
  now: number
}) {
  const at = dueAt({ schedule, lastLaunchedAt })

  return (
    <div className="flex items-center gap-2 text-xs text-scheduled">
      <CalendarClock className="size-3.5 shrink-0" />
      <span className="font-medium">{describeSchedule(schedule)}</span>
      <span className="text-muted-foreground">
        {at === null
          ? "Changes here are kept for every time it comes back"
          : at <= now
            ? "Due now. Launching starts a chat and keeps this for next time"
            : `Next ${formatWake(new Date(at).toISOString(), new Date(now))}. Changes here are kept for every time`}
      </span>
    </div>
  )
}
