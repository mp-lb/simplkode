import type { FeedState, SessionId } from "@mp-lb/simplkode-sessions"
import type { MessageId } from "@mp-lb/simplkode-contracts"
import { useState } from "react"
import { callSessions } from "../../../../server/callSessions"
import { useSessionsConnection } from "../../../../server/useSessionsConnection"
import type { ComposerHandle } from "../../../composer/ComposerHandle"
import { findRevertCheckpoint } from "../client-runtime/state/threadCheckpoints"
import type { MessagesTimelineRow } from "../components/chat/MessagesTimeline.logic"
import type { ChatMessage } from "../types"
import { restoreAttachments } from "./restoreAttachments"

/** A rewind the user asked for, waiting for them to confirm it. */
export type PendingRewind = {
  readonly turnCount: number
  readonly message: ChatMessage
}

/**
 * T3 Code's "Edit from here": asks first, then rewinds the conversation to
 * before a message and puts that message, with its attachments, back in the
 * composer. Files the agent changed stay as they are.
 */
export function useRewind(input: {
  readonly sessionId: SessionId
  readonly feed: FeedState
  readonly rows: ReadonlyArray<MessagesTimelineRow>
  readonly composer: ComposerHandle
}) {
  const connection = useSessionsConnection()
  const [pending, setPending] = useState<PendingRewind | null>(null)
  const [rewinding, setRewinding] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const ask = (turnCount: number, messageId: MessageId) => {
    const row = input.rows.find(
      (candidate) =>
        candidate.kind === "message" && candidate.message.id === messageId
    )
    if (row?.kind !== "message") return
    setFailure(null)
    setPending({ turnCount, message: row.message })
  }

  const rewind = async (target: PendingRewind) => {
    if (!connection) return setFailure("Not connected.")
    const checkpoint = findRevertCheckpoint(input.feed, target.turnCount)
    if (!checkpoint)
      return setFailure("The chat has changed. Pick a message to edit again.")
    const files = await restoreAttachments(target.message).catch(
      (error: unknown) =>
        error instanceof Error ? error.message : String(error)
    )
    if (typeof files === "string") return setFailure(files)
    const result = await callSessions(
      connection.client.rewind({
        id: input.sessionId,
        checkpointId: checkpoint.id,
        scopeId: checkpoint.scopeId,
      })
    )
    if (!result.ok) return setFailure(result.message)
    setPending(null)
    input.composer.setText(target.message.text)
    if (files.length > 0) input.composer.addFiles(files)
    input.composer.focus()
  }

  const confirm = async () => {
    if (pending === null || rewinding) return
    setFailure(null)
    setRewinding(true)
    try {
      await rewind(pending)
    } finally {
      setRewinding(false)
    }
  }

  const cancel = () => {
    if (!rewinding) setPending(null)
  }

  return { pending, rewinding, failure, ask, confirm, cancel }
}
