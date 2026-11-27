import type { Session } from "@mp-lb/simplcode-sessions"
import { useSetAtom } from "jotai"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { AccessPicker } from "./access/AccessPicker"
import { lastAccessAtom } from "./access/lastAccessAtom"
import { supportedAccess } from "./access/supportedAccess"
import { MessageComposer } from "./composer/MessageComposer"
import { useProviders } from "./data/useProviders"
import { ModelPicker } from "./model/ModelPicker"
import { lastModelAtom } from "./model/lastModelAtom"
import { toModelOptions } from "./model/toModelOptions"

/** A session's composer: follow-ups, stopping, and its model and access level. */
export function SessionComposer({
  session,
  onError,
}: {
  session: Session
  onError: (message: string | null) => void
}) {
  const connection = useSessionsConnection()
  const providers = useProviders()
  const setLastModel = useSetAtom(lastModelAtom)
  const setLastAccess = useSetAtom(lastAccessAtom)

  // A session keeps its provider; only that provider's models are offered.
  const options = toModelOptions(providers ?? []).filter(
    (option) => option.providerId === session.model.provider
  )

  const busy = session.status !== "idle"

  const call = async (effect: Parameters<typeof callSessions>[0]) => {
    onError(null)

    const result = await callSessions(effect)

    if (!result.ok) onError(result.message)

    return result.ok
  }

  return (
    <MessageComposer
      placeholder={busy ? "Steer the agent…" : "Reply…"}
      disabled={!connection}
      running={busy}
      leadingControls={
        <AccessPicker
          levels={supportedAccess(providers, session.model.provider)}
          value={session.access}
          disabled={!connection}
          onChange={(access) => {
            setLastAccess(access)
            if (connection)
              void call(connection.client.update({ id: session.id, access }))
          }}
        />
      }
      trailingControls={
        <ModelPicker
          options={options}
          value={session.model}
          disabled={!connection}
          onChange={(model) => {
            setLastModel(model)
            if (connection)
              void call(connection.client.update({ id: session.id, model }))
          }}
        />
      }
      onStop={() => {
        if (connection) void call(connection.client.stop({ id: session.id }))
      }}
      onSend={async (text, attachments) =>
        connection
          ? call(
              connection.client.send({
                id: session.id,
                prompt: { text, attachments },
              })
            )
          : false
      }
    />
  )
}
