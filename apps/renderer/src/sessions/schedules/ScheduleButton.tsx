import type { DraftSchedule } from "@mp-lb/simplkode-app"
import { CalendarClock } from "lucide-react"
import { useState } from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { defaultSchedule } from "./defaultSchedule"
import { ScheduleEditor } from "./ScheduleEditor"

/**
 * A new chat's schedule button, opening the editor: scheduling a draft
 * makes it come back as a draft on its schedule, rather than being used up
 * by launching.
 */
export function ScheduleButton({
  schedule,
  onChange,
}: {
  schedule: DraftSchedule | null
  onChange: (schedule: DraftSchedule | null) => void
}) {
  const [open, setOpen] = useState(false)
  const label = schedule ? "Edit schedule" : "Schedule"

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={label}
                  className={cn(
                    schedule && "text-scheduled hover:text-scheduled"
                  )}
                />
              }
            />
          }
        >
          <CalendarClock />
        </TooltipTrigger>
        {/* Below, like the header's other buttons. */}
        <TooltipContent side="bottom">{label}</TooltipContent>
      </Tooltip>
      <PopoverContent align="end" className="w-80">
        {/* Remounted on each opening, so it starts from what's saved. */}
        {open ? (
          <ScheduleEditor
            initial={schedule ?? defaultSchedule(new Date())}
            scheduled={schedule !== null}
            onSave={(next) => {
              onChange(next)
              setOpen(false)
            }}
            onRemove={() => {
              onChange(null)
              setOpen(false)
            }}
          />
        ) : null}
      </PopoverContent>
    </Popover>
  )
}
