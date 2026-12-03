import { CircleCheck, CircleDashed, CircleX } from "lucide-react"
import { Spinner } from "@/components/Spinner"
import type { JobStepStatus } from "./SetupJob"

/** A step's status at a glance: waiting, running, done (green) or failed (red). */
export function SetupStepIcon({ status }: { status: JobStepStatus }) {
  switch (status) {
    case "pending":
      return (
        <CircleDashed
          aria-label="Waiting"
          className="size-4 text-muted-foreground"
        />
      )
    case "running":
      return (
        <Spinner label="Running" className="size-4 text-muted-foreground" />
      )
    case "done":
      return (
        <CircleCheck
          aria-label="Done"
          className="size-4 text-green-600 dark:text-green-500"
        />
      )
    case "failed":
      return <CircleX aria-label="Failed" className="size-4 text-destructive" />
  }
}
