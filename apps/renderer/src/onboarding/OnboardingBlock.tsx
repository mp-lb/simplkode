import { Check, ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"
import type { OnboardingStep } from "./OnboardingStep"

/**
 * One step as an accordion block: its number, or a check once it's done,
 * and its title. Open, it shows the step; done and folded, a summary, and
 * clicking it opens it again.
 */
export function OnboardingBlock({
  step,
  number,
  done,
  open,
  onToggle,
  onDone,
}: {
  step: OnboardingStep
  number: number
  done: boolean
  open: boolean
  onToggle: () => void
  onDone: () => void
}) {
  const bodyId = `onboarding-${step.id}`

  return (
    <section
      aria-labelledby={`${bodyId}-title`}
      className={cn("border transition-colors", open && "border-foreground/30")}
    >
      <button
        type="button"
        disabled={!done}
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={onToggle}
        className="flex w-full items-center gap-3 p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring enabled:hover:bg-muted/50"
      >
        <span
          aria-hidden
          className={cn(
            "grid size-6 shrink-0 place-items-center rounded-full border text-xs",
            done && "border-primary bg-primary text-primary-foreground",
            !done && !open && "text-muted-foreground"
          )}
        >
          {done ? (
            <Check className="size-3.5 animate-in duration-300 zoom-in-50" />
          ) : (
            number
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span
            id={`${bodyId}-title`}
            className={cn(
              "text-sm font-medium",
              !done && !open && "text-muted-foreground"
            )}
          >
            {step.title}
          </span>
          {done && !open ? (
            <span className="truncate text-muted-foreground">
              <step.Summary />
            </span>
          ) : null}
        </span>
        {done ? (
          <ChevronDown
            aria-hidden
            className={cn(
              "size-4 text-muted-foreground transition-transform",
              open && "rotate-180"
            )}
          />
        ) : null}
      </button>
      {open ? (
        <div
          id={bodyId}
          className="flex animate-in flex-col gap-4 px-4 pb-4 duration-200 fade-in slide-in-from-top-1 sm:pl-13"
        >
          <p className="text-muted-foreground">{step.description}</p>
          <step.Content onDone={onDone} />
        </div>
      ) : null}
    </section>
  )
}
