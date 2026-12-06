import type { GitRepoStatus, GitTarget } from "@mp-lb/simplcode-app"
import { useState } from "react"
import { Accordion } from "@/components/ui/accordion"
import { Spinner } from "@/components/Spinner"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { GitStatusRow } from "./GitStatusRow"
import { useRunOnce } from "./useRunOnce"

/** Reads the targeted repos' status and lists it, one repo open at a time. */
export function GitStatusRun({
  target,
  onDone,
}: {
  target: GitTarget
  onDone: () => void
}) {
  const connection = useSessionsConnection()

  const [state, setState] = useState<
    | { readonly kind: "loading" }
    | {
        readonly kind: "loaded"
        readonly statuses: ReadonlyArray<GitRepoStatus>
      }
    | { readonly kind: "failed"; readonly message: string }
  >({ kind: "loading" })

  useRunOnce(() => {
    if (!connection) return
    void callSessions(connection.app.gitStatus({ target })).then((result) => {
      setState(
        result.ok
          ? { kind: "loaded", statuses: result.value }
          : { kind: "failed", message: result.message }
      )

      onDone()
    })
  })

  if (state.kind === "loading")
    return <Spinner label="Reading status" className="size-4" />
  if (state.kind === "failed")
    return <p className="text-destructive">{state.message}</p>
  if (state.statuses.length === 0) return <p>No repos.</p>

  return (
    <Accordion className="max-h-[50vh] overflow-y-auto">
      {state.statuses.map((status) => (
        <GitStatusRow key={status.repoId} status={status} />
      ))}
    </Accordion>
  )
}
