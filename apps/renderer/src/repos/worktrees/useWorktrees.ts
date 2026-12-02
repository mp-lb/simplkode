import type { RepoId, Worktree } from "@mp-lb/simplcode-app"
import { useCallback, useEffect, useState } from "react"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"

type Worktrees =
  | { readonly kind: "loading" }
  | { readonly kind: "failed"; readonly message: string }
  | { readonly kind: "loaded"; readonly worktrees: ReadonlyArray<Worktree> }

/** A repo's worktrees, looked up on mount and again on `refresh`. */
export function useWorktrees(repoId: RepoId) {
  const connection = useSessionsConnection()
  const [state, setState] = useState<Worktrees>({ kind: "loading" })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (!connection) return
    let current = true
    void callSessions(connection.app.worktrees({ repoId })).then((result) => {
      if (!current) return
      setState(
        result.ok
          ? { kind: "loaded", worktrees: result.value }
          : { kind: "failed", message: result.message }
      )
    })

    return () => {
      current = false
    }
  }, [connection, repoId, version])

  const refresh = useCallback(() => setVersion((v) => v + 1), [])

  return { state, refresh }
}
