import type {
  RepoId,
  ZapperAction,
  ZapperRepoOverview,
} from "@mp-lb/simplcode-app"
import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useAppSettings } from "../../appSettings/useAppSettings"
import { useRepos } from "../../repos/useRepos"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { useSessionLabels } from "../data/useSessionLabels"

const POLL_INTERVAL_MS = 15_000

const emptyOverviews: ReadonlyArray<ZapperRepoOverview> = []

const taskKey = (repoId: RepoId, taskName: string) => `${repoId}:${taskName}`

/**
 * Live Zapper status and actions for one session's repos. Does nothing while
 * the Zapper integration is off or the session has no repos.
 */
export function useSessionZapper(sessionId: SessionId) {
  const connection = useSessionsConnection()
  const settings = useAppSettings()
  const repos = useRepos()
  const links = useSessionLabels().get(sessionId)?.repos
  const enabled = settings?.integrations?.zapper === true

  const repoKey = useMemo(() => {
    if (!links || links.length === 0) return ""

    return repos
      .flatMap((repo) => {
        const link = links.find((entry) => entry.id === repo.id)

        return link
          ? [`${repo.id}:${link.worktree ?? repo.localPath}:${repo.slug}`]
          : []
      })
      .join("|")
  }, [links, repos])

  const activeKey = enabled && repoKey !== "" ? `${sessionId}|${repoKey}` : ""

  const [snapshot, setSnapshot] = useState<{
    readonly key: string
    readonly overviews: ReadonlyArray<ZapperRepoOverview>
  }>({ key: "", overviews: emptyOverviews })

  const [refreshing, setRefreshing] = useState(false)

  const [busyRepoIds, setBusyRepoIds] = useState<ReadonlySet<RepoId>>(
    () => new Set()
  )

  const [runningTasks, setRunningTasks] = useState<ReadonlySet<string>>(
    () => new Set()
  )

  const requestIdRef = useRef(0)

  const overviews =
    activeKey !== "" && snapshot.key === activeKey
      ? snapshot.overviews
      : emptyOverviews

  const fetchOverview = useCallback(async () => {
    if (!connection || activeKey === "") return

    const requestId = (requestIdRef.current += 1)

    const result = await callSessions(
      connection.app.zapperOverview({ sessionId })
    )

    if (requestIdRef.current !== requestId) return

    if (result.ok) {
      setSnapshot({ key: activeKey, overviews: result.value })
    }
  }, [activeKey, connection, sessionId])

  const refresh = useCallback(async () => {
    if (!connection || activeKey === "") return

    setRefreshing(true)

    try {
      await fetchOverview()
    } finally {
      setRefreshing(false)
    }
  }, [activeKey, connection, fetchOverview])

  useEffect(() => {
    if (!connection || activeKey === "") return

    let cancelled = false
    const requestId = (requestIdRef.current += 1)

    void callSessions(connection.app.zapperOverview({ sessionId })).then(
      (result) => {
        if (cancelled || requestIdRef.current !== requestId) return

        if (result.ok) {
          setSnapshot({ key: activeKey, overviews: result.value })
        }
      }
    )

    return () => {
      cancelled = true
    }
  }, [activeKey, connection, sessionId])

  const hasZapRepos = overviews.length > 0

  useEffect(() => {
    if (!enabled || !hasZapRepos) return

    const timer = window.setInterval(() => {
      void fetchOverview()
    }, POLL_INTERVAL_MS)

    const onFocus = () => {
      void fetchOverview()
    }

    window.addEventListener("focus", onFocus)

    return () => {
      window.clearInterval(timer)
      window.removeEventListener("focus", onFocus)
    }
  }, [enabled, fetchOverview, hasZapRepos])

  const runCommand = useCallback(
    async (input: {
      repoId: RepoId
      action: ZapperAction
      target?: string | undefined
      params?: Record<string, string> | undefined
    }): Promise<{ ok: true } | { ok: false; message: string }> => {
      if (!connection)
        return { ok: false, message: "Not connected to the local server." }

      const key =
        input.action === "task" && input.target
          ? taskKey(input.repoId, input.target)
          : null

      if (key) {
        setRunningTasks((current) => new Set(current).add(key))
      } else {
        setBusyRepoIds((current) => new Set(current).add(input.repoId))
      }

      try {
        const result = await callSessions(
          connection.app.zapperCommand({
            sessionId,
            repoId: input.repoId,
            action: input.action,
            target: input.target,
            params: input.params,
          })
        )

        await fetchOverview()

        return result.ok ? { ok: true } : result
      } finally {
        if (key) {
          setRunningTasks((current) => {
            const next = new Set(current)

            next.delete(key)

            return next
          })
        } else {
          setBusyRepoIds((current) => {
            const next = new Set(current)

            next.delete(input.repoId)

            return next
          })
        }
      }
    },
    [connection, fetchOverview, sessionId]
  )

  const openLink = useCallback(
    async (
      repoId: RepoId,
      url: string
    ): Promise<{ ok: true } | { ok: false; message: string }> => {
      if (!connection)
        return { ok: false, message: "Not connected to the local server." }

      const result = await callSessions(
        connection.app.zapperOpenLink({ sessionId, repoId, url })
      )

      return result.ok ? { ok: true } : result
    },
    [connection, sessionId]
  )

  return {
    overviews,
    refreshing,
    busyRepoIds,
    runningTasks,
    isTaskRunning: (repoId: RepoId, taskName: string) =>
      runningTasks.has(taskKey(repoId, taskName)),
    refresh,
    runCommand,
    openLink,
  }
}
