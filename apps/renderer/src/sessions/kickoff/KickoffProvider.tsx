import { type ReactNode, useCallback, useMemo, useRef, useState } from "react"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { useDrafts } from "../drafts/useDrafts"
import type { FinishedSetup } from "./FinishedSetup"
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
 * its session still starts) while the user looks at other chats, and the
 * toolbar's job center can follow them. It keeps the ones that started
 * their session as history, for as long as the window is open. Needs the
 * `DraftsProvider` above it: a draft is deleted once its session starts,
 * unless it's scheduled, when it's kept for its next time.
 */
export function KickoffProvider({ children }: { children: ReactNode }) {
  const connection = useSessionsConnection()
  const drafts = useDrafts()
  const [jobs, setJobs] = useState<ReadonlyMap<string, SetupJob>>(new Map())
  const [finished, setFinished] = useState<ReadonlyArray<FinishedSetup>>([])
  const cancels = useRef(new Map<string, () => void>())
  const watchers = useRef(new Map<string, number>())

  const dismiss = useCallback((draftId: string) => {
    cancels.current.delete(draftId)
    setJobs((current) => without(current, draftId))
  }, [])

  const kickOff = useCallback(
    (draftId: string, input: KickoffInput) => {
      if (!connection) return

      const startedAt = Date.now()

      setJobs((current) =>
        new Map(current).set(draftId, {
          input,
          startedAt,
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

        setFinished((current) => [
          ...current,
          {
            draftId,
            label: input.label,
            session,
            startedAt,
            finishedAt: Date.now(),
          },
        ])

        if (drafts.byId?.get(draftId)?.schedule) drafts.launched(draftId)
        else drafts.remove(draftId)
        if (!watchers.current.get(draftId)) dismiss(draftId)
      })
    },
    [connection, drafts, dismiss]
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

  const clearFinished = useCallback(() => setFinished([]), [])

  const value = useMemo<Kickoffs>(
    () => ({ jobs, finished, clearFinished, kickOff, cancel, dismiss, watch }),
    [jobs, finished, clearFinished, kickOff, cancel, dismiss, watch]
  )

  return <KickoffContext value={value}>{children}</KickoffContext>
}
