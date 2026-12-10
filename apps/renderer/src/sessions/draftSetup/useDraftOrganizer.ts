import type { DraftOrganization, OrganizerError } from "@mp-lb/simplkode-app"
import { useEffect, useRef, useState } from "react"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { createOrganizerRunner } from "./createOrganizerRunner"
import { organizeDraftCall } from "./organizeDraftCall"
import type { OrganizerRequest } from "./OrganizerRequest"

type Failure = {
  readonly reason: OrganizerError["reason"]
  readonly message: string
}

// Kicking off waits at most this long for the organizer.
const SETTLE_TIMEOUT_MS = 15_000

/**
 * The organizer for a draft being written: `update` it whenever the
 * request changes, and its picks arrive in `onAnswer`. Each call is also
 * given its picks so far (`previous`, read as the call starts), which
 * aren't part of the request so that applying them doesn't ask again. `calling` while a
 * call is under way; `failure` once it has given up, after
 * which the user fills things in themselves. `settle` waits for it to
 * catch up (or give up), before kicking off.
 */
export function useDraftOrganizer(
  onAnswer: (picks: DraftOrganization) => void,
  previous: () => DraftOrganization
) {
  const connection = useSessionsConnection()
  const [calling, setCalling] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const answer = useRef(onAnswer)
  const picksSoFar = useRef(previous)

  useEffect(() => {
    answer.current = onAnswer
    picksSoFar.current = previous
  })

  const runnerRef = useRef<ReturnType<typeof createOrganizerRunner> | null>(
    null
  )

  useEffect(() => {
    if (!connection) return

    const created = createOrganizerRunner({
      organize: (request, signal) =>
        organizeDraftCall(connection, request, picksSoFar.current(), signal),
      onAnswer: (picks) => answer.current(picks),
      onFailure: (reason, message) => setFailure({ reason, message }),
      onCallingChange: setCalling,
    })

    runnerRef.current = created

    return () => {
      created.dispose()
      runnerRef.current = null
    }
  }, [connection])

  return {
    calling,
    failure,
    update: (request: OrganizerRequest | null) =>
      runnerRef.current?.update(request),
    settle: () =>
      Promise.race([
        runnerRef.current?.settle() ?? Promise.resolve(),
        new Promise<void>((resolve) => setTimeout(resolve, SETTLE_TIMEOUT_MS)),
      ]),
  }
}
