import type { GitRepoResult, GitTarget, RepoId } from "@mp-lb/simplcode-app"
import { useState } from "react"
import { Accordion } from "@/components/ui/accordion"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { GitPublishPrompt } from "./GitPublishPrompt"
import { GitResultRow } from "./GitResultRow"
import type { GitRow } from "./GitRow"
import { runGitSync } from "./runGitSync"
import { useRunOnce } from "./useRunOnce"
import { WorkflowSection } from "./WorkflowSection"

/** Narrows a target to some of its repos, to publish just those. */
const narrow = (
  target: GitTarget,
  repoIds: ReadonlyArray<RepoId>
): GitTarget =>
  target._tag === "all" ? { _tag: "all", repoIds } : { ...target, repoIds }

/**
 * Syncs the targeted repos, showing each result as it arrives, then offers
 * to publish branches with no upstream yet.
 */
export function GitSyncRun({
  target,
  rows,
  onDone,
}: {
  target: GitTarget
  rows: ReadonlyArray<GitRow>
  onDone: () => void
}) {
  const connection = useSessionsConnection()

  const [results, setResults] = useState<ReadonlyMap<RepoId, GitRepoResult>>(
    new Map()
  )

  const [phase, setPhase] = useState<
    "syncing" | "asking" | "publishing" | "done"
  >("syncing")

  const [error, setError] = useState<string | null>(null)

  const sync = async (syncTarget: GitTarget, publish: boolean) => {
    if (!connection) return []
    const arrived: GitRepoResult[] = []

    const outcome = await runGitSync(
      connection,
      { target: syncTarget, publish },
      (result) => {
        arrived.push(result)
        setResults((current) => new Map(current).set(result.repoId, result))
      }
    )

    if (!outcome.ok) setError(outcome.message)
    return arrived
  }

  const finish = () => {
    setPhase("done")
    onDone()
  }

  useRunOnce(() => {
    void sync(target, false).then((arrived) => {
      if (arrived.some((result) => result.status === "needs_publish"))
        setPhase("asking")
      else finish()
    })
  })

  const unpublished = [...results.values()].filter(
    (result) => result.status === "needs_publish"
  )

  const publish = () => {
    setPhase("publishing")
    setResults((current) => {
      const next = new Map(current)
      for (const result of unpublished) next.delete(result.repoId)
      return next
    })

    void sync(
      narrow(
        target,
        unpublished.map((result) => result.repoId)
      ),
      true
    ).then(finish)
  }

  return (
    <>
      <Accordion className="max-h-[50vh] overflow-y-auto">
        {rows.map((row) => (
          <GitResultRow
            key={row.repoId}
            value={row.repoId}
            slug={row.slug}
            result={results.get(row.repoId) ?? null}
          />
        ))}
      </Accordion>
      {error ? <p className="text-destructive">{error}</p> : null}
      {phase === "asking" ? (
        <WorkflowSection title="Publish">
          <GitPublishPrompt
            branches={unpublished.map(
              (result) => `${result.slug}:${result.branch ?? ""}`
            )}
            onPublish={publish}
            onSkip={finish}
          />
        </WorkflowSection>
      ) : null}
    </>
  )
}
