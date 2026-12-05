import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { SetupJob } from "./SetupJob"
import { SetupStepRow } from "./SetupStepRow"

const titles: Record<SetupJob["phase"], string> = {
  running: "Launching",
  failed: "Launch failed",
  started: "Started",
}

/**
 * A kick-off's progress under the draft: each step with its status and
 * output. While it runs it can be cancelled; once it fails, the draft can
 * be deleted, edited or the kick-off tried again.
 */
export function SetupJobCard({
  job,
  onCancel,
  onDelete,
  onEdit,
  onRetry,
}: {
  job: SetupJob
  onCancel: () => void
  onDelete: () => void
  onEdit: () => void
  onRetry: () => void
}) {
  return (
    <Card aria-live="polite" aria-label="Launch">
      <CardHeader>
        <CardTitle>{titles[job.phase]}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {job.steps.length === 0 && job.phase === "running" ? (
          <p className="text-muted-foreground">Planning the steps…</p>
        ) : (
          <ol className="flex flex-col gap-3">
            {job.steps.map((step) => (
              <SetupStepRow key={step.id} step={step} />
            ))}
          </ol>
        )}
        {job.error ? (
          <p role="alert" className="text-destructive">
            {job.error}
          </p>
        ) : null}
      </CardContent>
      {job.phase !== "started" ? (
        <CardFooter className="justify-end gap-2">
          {job.phase === "running" ? (
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          ) : (
            <>
              <Button type="button" variant="destructive" onClick={onDelete}>
                Delete draft
              </Button>
              <Button type="button" variant="outline" onClick={onEdit}>
                Edit
              </Button>
              <Button type="button" onClick={onRetry}>
                Try again
              </Button>
            </>
          )}
        </CardFooter>
      ) : null}
    </Card>
  )
}
