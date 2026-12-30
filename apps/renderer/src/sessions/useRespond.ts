import type {
  RequestId,
  RequestResponse,
  SessionId,
} from "@mp-lb/simplkode-sessions"
import { useState } from "react"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { useWakeOnReply } from "./snooze/useWakeOnReply"

/**
 * Answers a session's requests, tracking which answers are on their way.
 * Answering wakes a snoozed session, as replying does.
 */
export function useRespond(id: SessionId) {
  const connection = useSessionsConnection()
  const wake = useWakeOnReply(id)

  const [responding, setResponding] = useState<ReadonlySet<RequestId>>(
    new Set()
  )

  const respond = async (requestId: RequestId, response: RequestResponse) => {
    if (!connection) return { ok: false as const, message: "Not connected." }

    wake()
    setResponding((current) => new Set(current).add(requestId))

    try {
      return await callSessions(
        connection.client.respond({ id, requestId, response })
      )
    } finally {
      setResponding((current) => {
        const next = new Set(current)
        next.delete(requestId)

        return next
      })
    }
  }

  return { respond, responding }
}
