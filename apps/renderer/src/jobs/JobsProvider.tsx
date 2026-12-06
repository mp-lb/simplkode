import type { Job } from "@mp-lb/simplcode-app"
import { type ReactNode, useMemo } from "react"
import { useLiveStream } from "../server/useLiveStream"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { JobsContext } from "./jobsContext"

const none: ReadonlyArray<Job> = []

/** Follows the server's background jobs once, for the sidebar and dialogs. */
export function JobsProvider({ children }: { children: ReactNode }) {
  const connection = useSessionsConnection()

  const stream = useMemo(
    () => (connection ? connection.app.jobs() : null),
    [connection]
  )

  const jobs = useLiveStream<ReadonlyArray<Job>, ReadonlyArray<Job>>(
    stream,
    none,
    (_, next) => next,
    { resetOnStart: false }
  )

  return <JobsContext value={jobs}>{children}</JobsContext>
}
