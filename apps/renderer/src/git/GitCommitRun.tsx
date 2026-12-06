import type { GitRepoResult, RepoId } from "@mp-lb/simplcode-app"
import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useState } from "react"
import { Accordion } from "@/components/ui/accordion"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { GitResultRow } from "./GitResultRow"
import { useRunOnce } from "./useRunOnce"

/** Commits every change in one of a chat's repos and shows how it went. */
export function GitCommitRun({
  sessionId,
  repoId,
  slug,
  message,
  onDone,
}: {
  sessionId: SessionId
  repoId: RepoId
  slug: string
  message: string
  onDone: () => void
}) {
  const connection = useSessionsConnection()
  const [result, setResult] = useState<GitRepoResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  useRunOnce(() => {
    if (!connection) return
    void callSessions(
      connection.app.gitCommit({ sessionId, repoId, message })
    ).then((outcome) => {
      if (outcome.ok) setResult(outcome.value)
      else setError(outcome.message)
      onDone()
    })
  })

  if (error) return <p className="text-destructive">{error}</p>

  return (
    <Accordion defaultValue={[repoId]}>
      <GitResultRow value={repoId} slug={slug} result={result} />
    </Accordion>
  )
}
