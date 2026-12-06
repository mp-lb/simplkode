import type { GitRepoResult, GitRepoStatus, RepoId } from "@mp-lb/simplcode-app"
import { useState } from "react"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"
import type { GitEntry } from "./GitEntry"
import type { GitScope } from "./GitScope"
import { rowAction } from "./rowAction"
import { runGitSync } from "./runGitSync"
import { scopeTarget } from "./scopeTarget"

const without = (set: ReadonlySet<RepoId>, ids: ReadonlyArray<RepoId>) =>
  new Set([...set].filter((id) => !ids.includes(id)))

/**
 * What the git list's rows do, and what's going on: the repos at work, each
 * repo's last result, the repos a commit message is being written for, and
 * the branches waiting for a go-ahead to publish. Statuses refresh after
 * every action.
 */
export function useGitActions(
  scope: GitScope,
  statuses: ReadonlyArray<GitRepoStatus>,
  refresh: () => Promise<void>
) {
  const connection = useSessionsConnection()
  const [busy, setBusy] = useState<ReadonlySet<RepoId>>(new Set())

  const [results, setResults] = useState<ReadonlyMap<RepoId, GitRepoResult>>(
    new Map()
  )

  const [committing, setCommitting] = useState<ReadonlyArray<RepoId> | null>(
    null
  )

  const [unpublished, setUnpublished] = useState<ReadonlyArray<RepoId> | null>(
    null
  )

  const [error, setError] = useState<string | null>(null)

  const record = (result: GitRepoResult) =>
    setResults((current) => new Map(current).set(result.repoId, result))

  const track = async (
    ids: ReadonlyArray<RepoId>,
    work: () => Promise<void>
  ) => {
    setError(null)
    setBusy((current) => new Set([...current, ...ids]))

    try {
      await work()
    } finally {
      setBusy((current) => without(current, ids))
      await refresh()
    }
  }

  const sync = (ids: ReadonlyArray<RepoId>, publish: boolean) =>
    track(ids, async () => {
      if (!connection) return
      const arrived: GitRepoResult[] = []

      const outcome = await runGitSync(
        connection,
        { target: scopeTarget(scope, ids), publish },
        (result) => {
          arrived.push(result)
          record(result)
        }
      )

      if (!outcome.ok) setError(outcome.message)

      const waiting = arrived
        .filter((result) => result.status === "needs_publish")
        .map((result) => result.repoId)

      if (!publish && waiting.length > 0) setUnpublished(waiting)
    })

  const commit = (message: string) => {
    const ids = committing ?? []
    setCommitting(null)
    void track(ids, async () => {
      if (!connection) return

      const outcome = await callSessions(
        connection.app.gitCommit({ target: scopeTarget(scope, ids), message })
      )

      if (outcome.ok) outcome.value.forEach(record)
      else setError(outcome.message)
    })
  }

  /** Runs a row's action; nothing while another is at work. */
  const run = (entry: GitEntry) => {
    if (busy.size > 0 || committing || unpublished) return

    if (entry.kind !== "repo") {
      if (entry.kind === "commitAll")
        setCommitting(
          statuses.filter((s) => s.changes.length > 0).map((s) => s.repoId)
        )
      else if (entry.enabled)
        void sync(
          statuses.map((s) => s.repoId),
          false
        )

      return
    }

    const action = rowAction(entry.status)
    const id = entry.status.repoId
    if (action === "commit") setCommitting([id])
    else if (action) void sync([id], action === "publish")
  }

  return {
    busy,
    results,
    committing,
    unpublished,
    error,
    run,
    commit,
    cancelCommit: () => setCommitting(null),
    publish: () => {
      const ids = unpublished ?? []
      setUnpublished(null)
      void sync(ids, true)
    },
    skipPublish: () => setUnpublished(null),
  }
}
