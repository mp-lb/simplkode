import type { Job } from "@mp-lb/simplkode-app"
import { TriangleAlert } from "lucide-react"
import { Spinner } from "@/components/Spinner"

/** A spinner while a job runs, a warning once it's stuck. */
export function JobStatusIcon({ job }: { job: Job }) {
  return job.state === "failed" ? (
    <TriangleAlert aria-label="Stuck" className="size-4 text-destructive" />
  ) : (
    <Spinner label="Running" className="size-4" />
  )
}
