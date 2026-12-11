import {
  applyTranscriptEvent,
  type SessionId,
  type Transcript,
  type TranscriptEvent,
} from "@mp-lb/simplkode-sessions"
import { useMemo } from "react"
import { useLiveStream } from "../../server/useLiveStream"
import { useSessionsConnection } from "../../server/useSessionsConnection"

/**
 * A session's live transcript; null until its snapshot arrives. A restarted
 * stream keeps showing the last one until its new snapshot replaces it.
 */
export function useTranscript(id: SessionId): Transcript | null {
  const connection = useSessionsConnection()

  const stream = useMemo(
    () => (connection ? connection.client.watch({ id }) : null),
    [connection, id]
  )

  return useLiveStream<TranscriptEvent, Transcript | null>(
    stream,
    null,
    applyTranscriptEvent,
    { resetOnStart: false }
  )
}
