import { cn } from "@/lib/utils"

/** Where the wizard is: one bar per step, filled up to the current one. */
export function WizardProgress({
  count,
  current,
}: {
  count: number
  current: number
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex flex-1 gap-1" aria-hidden>
        {Array.from({ length: count }, (_, index) => (
          <div
            key={index}
            className={cn(
              "h-1 flex-1 bg-muted",
              index <= current && "bg-primary"
            )}
          />
        ))}
      </div>
      <span className="text-muted-foreground">
        Step {current + 1} of {count}
      </span>
    </div>
  )
}
