import { useSetAtom } from "jotai"
import { type ReactNode, useCallback, useMemo, useRef, useState } from "react"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { useDrafts } from "../drafts/useDrafts"
import { lastReposAtom } from "../repos/lastReposAtom"
import { type Kickoffs, KickoffContext } from "./kickoffContext"
import type { KickoffInput } from "./KickoffInput"
import { runKickoff } from "./runKickoff"
import type { SetupJob } from "./SetupJob"

const without = <V,>(map: ReadonlyMap<string, V>, key: string) => {
  const next = new Map(map)
  next.delete(key)
  return next
}

/**
 * Runs drafts' kick-offs above any one screen, so a setup keeps going (and
 * its session still starts) while the user looks at other chats. Needs the
 * `DraftsProvider` above it: a draft is deleted once its session starts.
 */
export function KickoffProvider({ children }: { children: ReactNode }) {
  const connection = useSessionsConnection()
  const drafts = useDrafts()
  const setLastRepos = useSetAtom(lastReposAtom)
  const [jobs, setJobs] = useState<ReadonlyMap<string, SetupJob>>(new Map())
  const cancels = useRef(new Map<string, () => void>())
  const watchers = useRef(new Map<string, number>())

  const dismiss = useCallback((draftId: string) => {
    cancels.current.delete(draftId)
    setJobs((current) => without(current, draftId))
  }, [])

  const kickOff = useCallback(
    (draftId: string, input: KickoffInput) => {
      if (!connection) return

      setJobs((current) =>
        new Map(current).set(draftId, {
          input,
          phase: "running",
          steps: [],
          error: null,
          session: null,
        })
      )

      const update = (change: (job: SetupJob) => SetupJob) =>
        setJobs((current) => {
          const job = current.get(draftId)
          // A job cancelled meanwhile stays gone.
          return job ? new Map(current).set(draftId, change(job)) : current
        })

      void runKickoff(connection, input, update, (cancel) =>
        cancels.current.set(draftId, cancel)
      ).then((session) => {
        cancels.current.delete(draftId)
        if (!session) return

        drafts.remove(draftId)
        if (input.repos.repoIds.length > 0) setLastRepos(input.repos)
        if (!watchers.current.get(draftId)) dismiss(draftId)
      })
    },
    [connection, drafts, setLastRepos, dismiss]
  )

  const cancel = useCallback(
    (draftId: string) => {
      cancels.current.get(draftId)?.()
      dismiss(draftId)
    },
    [dismiss]
  )

  const watch = useCallback((draftId: string) => {
    const count = watchers.current
    count.set(draftId, (count.get(draftId) ?? 0) + 1)

    return () => {
      const left = (count.get(draftId) ?? 1) - 1
      if (left > 0) count.set(draftId, left)
      else count.delete(draftId)
    }
  }, [])

  const value = useMemo<Kickoffs>(
    () => ({ jobs, kickOff, cancel, dismiss, watch }),
    [jobs, kickOff, cancel, dismiss, watch]
  )

  return <KickoffContext value={value}>{children}</KickoffContext>
}
