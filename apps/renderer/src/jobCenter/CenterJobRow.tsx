import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import type { CenterJob, CenterJobAction } from "./CenterJob"
import { CenterJobIcon } from "./CenterJobIcon"
import { formatAgo } from "./formatAgo"

/**
 * One job in the job center: its state, title (opening it where it
 * belongs), how it stands and when, and what can be done about it.
 */
export function CenterJobRow({
  job,
  now,
  onOpen,
}: {
  job: CenterJob
  now: number
  /** Runs before the job opens, to close the job center. */
  onOpen: () => void
}) {
  const [error, setError] = useState<string | null>(null)

  const act = (action: CenterJobAction) => {
    setError(null)
    void Promise.resolve(action.run()).then((message) => {
      if (message) setError(message)
    })
  }

  const open = job.open

  return (
    <li className="flex gap-2 px-3 py-2">
      <span className="mt-0.5 flex shrink-0">
        <CenterJobIcon state={job.state} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {open ? (
          <button
            type="button"
            className="truncate text-left text-sm font-medium hover:underline"
            onClick={() => {
              onOpen()
              open()
            }}
          >
            {job.title}
          </button>
        ) : (
          <span className="truncate text-sm font-medium">{job.title}</span>
        )}
        <span className="truncate text-xs text-muted-foreground">
          {job.detail}
          {" · "}
          {formatAgo(job.finishedAt ?? job.startedAt, now)}
        </span>
        {job.state === "running" && job.progress && job.progress.total > 0 ? (
          <Progress
            aria-label="Progress"
            value={(job.progress.done / job.progress.total) * 100}
          />
        ) : null}
        {job.actions.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {job.actions.map((action) => (
              <Button
                key={action.label}
                type="button"
                size="xs"
                variant={action.destructive ? "destructive" : "outline"}
                onClick={() => act(action)}
              >
                {action.label}
              </Button>
            ))}
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        ) : null}
      </div>
    </li>
  )
}
