import { Button } from "@/components/ui/button"
import type { CenterJob } from "./CenterJob"
import { CenterJobRow } from "./CenterJobRow"

/** The job center's popover: every job worth showing, and clearing the ended ones. */
export function JobCenterPanel({
  jobs,
  now,
  onClear,
  onOpen,
}: {
  jobs: ReadonlyArray<CenterJob>
  /** The time the jobs were picked at, for how long ago each was. */
  now: number
  onClear: () => void
  onOpen: () => void
}) {
  const ended = jobs.some(
    (job) => job.state === "done" || job.state === "stopped"
  )

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between border-b px-3 py-2">
        <span className="text-sm font-medium">Jobs</span>
        <Button
          type="button"
          size="xs"
          variant="ghost"
          disabled={!ended}
          onClick={onClear}
        >
          Clear
        </Button>
      </div>
      {jobs.length === 0 ? (
        <p className="px-3 py-6 text-center text-sm text-muted-foreground">
          No jobs in the last day.
        </p>
      ) : (
        <ul className="flex max-h-96 flex-col divide-y overflow-y-auto">
          {jobs.map((job) => (
            <CenterJobRow key={job.key} job={job} now={now} onOpen={onOpen} />
          ))}
        </ul>
      )}
    </div>
  )
}
