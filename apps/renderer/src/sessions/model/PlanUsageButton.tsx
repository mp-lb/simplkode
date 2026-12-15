import type { Provider } from "@mp-lb/simplkode-sessions"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Progress } from "@/components/ui/progress"
import { usePlanUsage } from "./usePlanUsage"

const date = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
})

const percent = (value: number) =>
  value > 0 && value < 1
    ? "<1%"
    : value > 99 && value < 100
      ? ">99%"
      : `${Math.round(value)}%`

export const PlanUsageButton = ({
  provider,
  model,
}: {
  provider: Provider | undefined
  model: string
}) => {
  const reading = usePlanUsage(provider, model)
  if (!reading) return null

  const { usage, active, remaining } = reading

  const name =
    provider?.models.find((option) => option.id === model)?.name ?? model

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Plan usage, ${percent(remaining)} remaining`}
          />
        }
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          className={
            remaining <= 10 ? "text-destructive" : "text-muted-foreground"
          }
        >
          <circle cx="10" cy="10" r="8" opacity="0.22" />
          <circle
            cx="10"
            cy="10"
            r="8"
            transform="rotate(-90 10 10)"
            pathLength="100"
            strokeDasharray={`${remaining} 100`}
          />
        </svg>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="end"
        className="max-h-[var(--available-height)] overflow-auto"
      >
        <PopoverHeader>
          <PopoverTitle>Plan usage</PopoverTitle>
          <PopoverDescription>
            {usage.plan ?? provider?.name} · {name}
          </PopoverDescription>
        </PopoverHeader>
        {active.map((limit) => (
          <div key={limit.id} className="flex flex-col gap-1">
            <div className="flex justify-between gap-2">
              <span>{limit.label}</span>
              <span className="shrink-0 font-medium tabular-nums">
                {percent(limit.remaining)} left
              </span>
            </div>
            <Progress
              aria-label={`${limit.label} remaining`}
              value={limit.remaining}
            />
            {limit.resetsAt && (
              <span className="text-muted-foreground">
                Resets {date.format(Date.parse(limit.resetsAt))}
              </span>
            )}
          </div>
        ))}
        <div className="border-t pt-2 text-muted-foreground">
          Updated {date.format(Date.parse(usage.checkedAt))}
        </div>
      </PopoverContent>
    </Popover>
  )
}
