import type { QueuedPrompt, SessionId } from "@mp-lb/simplcode-sessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { useSessionCall } from "../useSessionCall"
import type { ComposerHandle } from "./ComposerHandle"
import { QueuedPrompts } from "./QueuedPrompts"

/** A session's queued prompts, driven through the sessions interface. */
export function SessionQueue({
  id,
  queue,
  composer,
  onError,
}: {
  id: SessionId
  queue: readonly QueuedPrompt[]
  composer: ComposerHandle
  onError: (message: string | null) => void
}) {
  const connection = useSessionsConnection()
  const call = useSessionCall(onError)

  const unqueue = (prompt: QueuedPrompt) =>
    connection
      ? call(connection.client.unqueue({ id, queuedId: prompt.id }))
      : Promise.resolve(false)

  return (
    <QueuedPrompts
      queue={queue}
      onSendNow={(prompt) => {
        if (connection)
          void call(connection.client.sendNow({ id, queuedId: prompt.id }))
      }}
      // Takes it out of the queue; sending it again queues it afresh.
      onEdit={(prompt) => {
        void unqueue(prompt).then((removed) => {
          if (!removed) return
          composer.setText(prompt.text)
          composer.focus()
        })
      }}
      onRemove={(prompt) => void unqueue(prompt)}
    />
  )
}
