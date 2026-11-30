import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useAtom } from "jotai"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { AccessPicker } from "./access/AccessPicker"
import { lastAccessAtom } from "./access/lastAccessAtom"
import { supportedAccess } from "./access/supportedAccess"
import { MessageComposer } from "./composer/MessageComposer"
import { useProviders } from "./data/useProviders"
import { ModelPicker } from "./model/ModelPicker"
import { lastModelAtom } from "./model/lastModelAtom"
import { resolveDraftModel } from "./model/resolveDraftModel"
import { toModelOptions } from "./model/toModelOptions"

/** The composer of a draft: its first prompt starts the session. */
export function DraftComposer({
  onStarted,
  onError,
}: {
  onStarted: (id: SessionId) => void
  onError: (message: string | null) => void
}) {
  const connection = useSessionsConnection()
  const providers = useProviders()
  const options = toModelOptions(providers ?? [])
  const [lastModel, setLastModel] = useAtom(lastModelAtom)
  const [lastAccess, setLastAccess] = useAtom(lastAccessAtom)
  const model = resolveDraftModel(options, lastModel)
  const levels = supportedAccess(providers, model?.provider ?? null)
  const access = levels.includes(lastAccess) ? lastAccess : levels[0]!

  return (
    <MessageComposer
      autoFocus
      placeholder={
        !connection || !providers
          ? "Connecting to the local server…"
          : !model
            ? "No agent is ready. Check that Claude is installed."
            : "What should we work on?"
      }
      disabled={!connection || !model}
      leadingControls={
        <AccessPicker levels={levels} value={access} onChange={setLastAccess} />
      }
      trailingControls={
        <ModelPicker options={options} value={model} onChange={setLastModel} />
      }
      onSend={async (text, attachments) => {
        if (!connection || !model) return false

        onError(null)

        const result = await callSessions(
          connection.client.start({
            prompt: { text, attachments },
            model,
            access,
          })
        )

        if (!result.ok) {
          onError(result.message)

          return false
        }

        onStarted(result.value)

        return true
      }}
    />
  )
}
