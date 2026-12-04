import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/Spinner"
import { cn } from "@/lib/utils"
import { CommandToRun } from "./CommandToRun"
import type { IntegrationRun } from "./IntegrationRun"
import { PageToOpen } from "./PageToOpen"
import { PromptForm } from "./PromptForm"
import { RunOutput } from "./RunOutput"

/**
 * An integration's latest run: what it's doing, what it needs from the
 * user (a page, a terminal command, a code), its output, and how it ended.
 */
export function IntegrationRunPanel({
  run,
  onAnswer,
  onStop,
  onDismiss,
}: {
  run: IntegrationRun
  onAnswer: (value: string) => void
  onStop: () => void
  onDismiss: () => void
}) {
  const running = run.status === "running"

  return (
    <div
      aria-live="polite"
      className="flex flex-col gap-2 border-t pt-2 text-xs"
    >
      <div className="flex items-center gap-2">
        {running ? <Spinner label={`${run.label} running`} /> : null}
        <p
          className={cn(
            "min-w-0 flex-1",
            run.status === "failed" && "text-destructive"
          )}
        >
          {running ? (run.progress ?? `${run.label}…`) : run.outcome}
        </p>
        {running ? (
          <Button size="xs" variant="ghost" onClick={onStop}>
            Stop
          </Button>
        ) : (
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label="Dismiss"
            onClick={onDismiss}
          >
            <X />
          </Button>
        )}
      </div>
      {run.url ? (
        <PageToOpen url={run.url.url} opened={run.url.opened} />
      ) : null}
      {run.terminal ? (
        <CommandToRun
          command={run.terminal.command}
          opened={run.terminal.opened}
        />
      ) : null}
      {run.prompt ? (
        <PromptForm
          key={run.prompt.promptId}
          label={run.prompt.label}
          secret={run.prompt.secret}
          onAnswer={onAnswer}
        />
      ) : null}
      {run.output !== "" ? <RunOutput output={run.output} /> : null}
    </div>
  )
}
