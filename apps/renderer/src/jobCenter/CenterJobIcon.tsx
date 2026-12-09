import { CircleCheck, CircleStop, TriangleAlert } from "lucide-react"
import { Spinner } from "@/components/Spinner"
import type { CenterJob } from "./CenterJob"

/** A job's state at a glance: spinning, stuck, done or stopped. */
export function CenterJobIcon({ state }: { state: CenterJob["state"] }) {
  switch (state) {
    case "running":
      return <Spinner label="Running" className="size-4" />
    case "failed":
      return (
        <TriangleAlert aria-label="Stuck" className="size-4 text-destructive" />
      )
    case "done":
      return (
        <CircleCheck
          aria-label="Done"
          className="size-4 text-muted-foreground"
        />
      )
    case "stopped":
      return (
        <CircleStop
          aria-label="Stopped"
          className="size-4 text-muted-foreground"
        />
      )
  }
}
