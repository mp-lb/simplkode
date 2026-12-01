import type { Session } from "@mp-lb/simplcode-sessions"
import type { Ref } from "react"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { AccessPicker } from "./access/AccessPicker"
import { supportedAccess } from "./access/supportedAccess"
import type { ComposerHandle } from "./composer/ComposerHandle"
import { MessageComposer } from "./composer/MessageComposer"
import { useProviders } from "./data/useProviders"
import { draftIds } from "./drafts/draftIds"
import { useDrafts } from "./drafts/useDrafts"
import { useSaveDraft } from "./drafts/useSaveDraft"
import { ModelPicker } from "./model/ModelPicker"
import { toModelOptions } from "./model/toModelOptions"
import { useSessionCall } from "./useSessionCall"

/**
 * A session's composer: follow-ups, stopping, and its model and access level.
 * Whatever's typed is kept as the chat's reply draft until it's sent.
 */
export function SessionComposer({
  session,
  onError,
  ref,
}: {
  session: Session
  onError: (message: string | null) => void
  ref?: Ref<ComposerHandle>
}) {
  const connection = useSessionsConnection()
  const providers = useProviders()

  // A session keeps its provider; only that provider's models are offered.
  const options = toModelOptions(providers ?? []).filter(
    (option) => option.providerId === session.model.provider
  )

  const busy = session.status === "running" || session.status === "waiting"
  const drafts = useDrafts()
  const { schedule, cancel } = useSaveDraft()
  const draftId = draftIds.reply(session.id)
  const draft = drafts.byId?.get(draftId)

  const call = useSessionCall(onError)

  return (
    <MessageComposer
      ref={ref}
      // Opening a chat puts the cursor in its message box.
      autoFocus
      // Starts again once the drafts load, with this chat's reply draft.
      key={drafts.byId === null ? "loading" : "loaded"}
      initial={draft}
      onEdit={(edit) =>
        schedule(draftId, {
          sessionId: session.id,
          title: null,
          ...edit,
          model: null,
          access: null,
          tags: [],
          notes: "",
          pinned: false,
        })
      }
      placeholder={busy ? "Steer the agent…" : "Reply…"}
      disabled={!connection}
      running={busy}
      // Changing these is for this chat only; new chats keep their defaults.
      trailingControls={
        <>
          <AccessPicker
            levels={supportedAccess(providers, session.model.provider)}
            value={session.access}
            disabled={!connection}
            onChange={(access) => {
              if (connection)
                void call(connection.client.update({ id: session.id, access }))
            }}
          />
          <ModelPicker
            options={options}
            value={session.model}
            disabled={!connection}
            onChange={(model) => {
              if (connection)
                void call(connection.client.update({ id: session.id, model }))
            }}
          />
        </>
      }
      onStop={() => {
        if (connection) void call(connection.client.stop({ id: session.id }))
      }}
      onSend={async (text, attachments) => {
        if (!connection) return false

        const sent = await call(
          connection.client.send({
            id: session.id,
            prompt: { text, attachments },
          })
        )

        // Replying brings a snoozed or archived session back, and uses up its draft.
        if (sent) {
          cancel()
          drafts.remove(draftId)
          void callSessions(
            connection.app.archive({ id: session.id, archived: false })
          )
        }

        return sent
      }}
    />
  )
}
