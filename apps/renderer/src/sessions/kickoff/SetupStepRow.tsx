import { ChevronRight } from "lucide-react"
import { useState } from "react"
import { cn } from "@/lib/utils"
import { CommandOutput } from "./output/CommandOutput"
import type { JobStep } from "./SetupJob"
import { SetupStepIcon } from "./SetupStepIcon"

/**
 * One step of a kick-off: its status, what it does, why it failed, and for
 * a command, its output. The output shows while it runs and once it
 * fails; otherwise it opens with a click.
 */
export function SetupStepRow({ step }: { step: JobStep }) {
  const [opened, setOpened] = useState<boolean | null>(null)
  const hasOutput = step.command !== null && step.status !== "pending"

  const open =
    hasOutput &&
    (opened ?? (step.status === "running" || step.status === "failed"))

  return (
    <li className="flex flex-col gap-2">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 shrink-0">
          <SetupStepIcon status={step.status} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span
            className={cn(step.status === "pending" && "text-muted-foreground")}
          >
            {step.label}
          </span>
          {step.command ? (
            <code className="truncate font-mono text-xs text-muted-foreground">
              {step.command}
            </code>
          ) : null}
          {step.error ? (
            <span role="alert" className="text-destructive">
              {step.error}
            </span>
          ) : null}
        </div>
        {hasOutput ? (
          <button
            type="button"
            aria-expanded={open}
            className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => setOpened(!open)}
          >
            Output
            <ChevronRight
              className={cn("size-3 transition-transform", open && "rotate-90")}
            />
          </button>
        ) : null}
      </div>
      {open ? <CommandOutput output={step.output} /> : null}
    </li>
  )
}
