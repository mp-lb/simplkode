import type { EnvironmentId, ThreadId } from "@mp-lb/simplcode-contracts"
import { useAtom } from "jotai"
import { AccessModePicker } from "./access/AccessModePicker"
import { lastRuntimeModeAtom } from "./access/lastRuntimeModeAtom"
import { useSupportedRuntimeModes } from "./access/useSupportedRuntimeModes"
import { MessageComposer } from "./composer/MessageComposer"
import { ModelPicker } from "./model/ModelPicker"
import { lastModelSelectionAtom } from "./model/lastModelSelectionAtom"
import { resolveDraftModelSelection } from "./model/resolveDraftModelSelection"
import { useModelOptions } from "./model/useModelOptions"
import { useStartSession } from "./useStartSession"

/** The composer of a draft: its first message starts the session. */
export function DraftComposer({
  environmentId,
  folder,
  canOperate,
  onStarted,
  onError,
}: {
  environmentId: EnvironmentId
  folder: string | null
  canOperate: boolean
  onStarted: (threadId: ThreadId) => void
  onError: (message: string | null) => void
}) {
  const options = useModelOptions(environmentId)
  const [lastModel, setLastModel] = useAtom(lastModelSelectionAtom)
  const [runtimeMode, setRuntimeMode] = useAtom(lastRuntimeModeAtom)
  const modelSelection = resolveDraftModelSelection(options, lastModel)
  const modes = useSupportedRuntimeModes(
    environmentId,
    modelSelection?.instanceId ?? null
  )
  const startSession = useStartSession()

  return (
    <MessageComposer
      environmentId={environmentId}
      placeholder={
        !canOperate
          ? "Signing in…"
          : !modelSelection
            ? "No agent is ready. Check that Claude or Codex is installed."
            : "What should we work on?"
      }
      disabled={!canOperate || !folder || !modelSelection}
      leadingControls={
        <AccessModePicker
          modes={modes}
          value={modes.includes(runtimeMode) ? runtimeMode : modes[0]!}
          onChange={setRuntimeMode}
        />
      }
      trailingControls={
        <ModelPicker
          options={options}
          value={modelSelection}
          onChange={setLastModel}
        />
      }
      onSend={async (text, attachments) => {
        if (!folder || !modelSelection) return false

        onError(null)

        try {
          onStarted(
            await startSession({
              environmentId,
              folder,
              text,
              attachments,
              modelSelection,
              runtimeMode: modes.includes(runtimeMode)
                ? runtimeMode
                : modes[0]!,
            })
          )

          return true
        } catch (cause) {
          onError(cause instanceof Error ? cause.message : String(cause))

          return false
        }
      }}
    />
  )
}
