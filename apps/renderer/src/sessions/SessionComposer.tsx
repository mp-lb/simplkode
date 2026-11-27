import type {
  EnvironmentId,
  ModelSelection,
  RuntimeMode,
  ThreadId,
} from "@mp-lb/simplcode-contracts"
import { useSetAtom } from "jotai"
import { newMessageId } from "~/lib/utils"
import { useOrchestrationCommand } from "~/state/use-orchestration-command"
import { threadEnvironment } from "~/state/threads"
import { DEFAULT_INTERACTION_MODE } from "~/types"
import { AccessModePicker } from "./access/AccessModePicker"
import { lastRuntimeModeAtom } from "./access/lastRuntimeModeAtom"
import { useSupportedRuntimeModes } from "./access/useSupportedRuntimeModes"
import { MessageComposer } from "./composer/MessageComposer"
import { ModelPicker } from "./model/ModelPicker"
import { lastModelSelectionAtom } from "./model/lastModelSelectionAtom"
import { useModelOptions } from "./model/useModelOptions"

/** A session's composer: follow-ups, stopping, and its model and access mode. */
export function SessionComposer({
  environmentId,
  threadId,
  modelSelection,
  runtimeMode,
  canOperate,
  running,
  onError,
}: {
  environmentId: EnvironmentId
  threadId: ThreadId
  modelSelection: ModelSelection | null
  runtimeMode: RuntimeMode
  canOperate: boolean
  running: boolean
  onError: (message: string | null) => void
}) {
  const command = { reportFailure: false } as const
  const startTurn = useOrchestrationCommand(
    threadEnvironment.startTurn,
    command
  )
  const interruptTurn = useOrchestrationCommand(
    threadEnvironment.interruptTurn,
    command
  )
  const setModelSelection = useOrchestrationCommand(
    threadEnvironment.setModelSelection,
    command
  )
  const setRuntimeMode = useOrchestrationCommand(
    threadEnvironment.setRuntimeMode,
    command
  )
  const setLastModel = useSetAtom(lastModelSelectionAtom)
  const setLastRuntimeMode = useSetAtom(lastRuntimeModeAtom)
  // A session keeps its agent; only that agent's models are offered.
  const options = useModelOptions(environmentId).filter(
    (option) => option.selection.instanceId === modelSelection?.instanceId
  )
  const modes = useSupportedRuntimeModes(
    environmentId,
    modelSelection?.instanceId ?? null
  )

  return (
    <MessageComposer
      environmentId={environmentId}
      placeholder={
        !canOperate
          ? "Signing in…"
          : running
            ? "Steer or queue a message…"
            : "Reply…"
      }
      disabled={!canOperate}
      running={running}
      leadingControls={
        <AccessModePicker
          modes={modes}
          value={runtimeMode}
          disabled={!canOperate}
          onChange={(mode) => {
            setLastRuntimeMode(mode)
            void setRuntimeMode({
              environmentId,
              input: { threadId, runtimeMode: mode },
            })
          }}
        />
      }
      trailingControls={
        <ModelPicker
          options={options}
          value={modelSelection}
          disabled={!canOperate}
          onChange={(selection) => {
            setLastModel(selection)
            void setModelSelection({
              environmentId,
              input: { threadId, modelSelection: selection },
            })
          }}
        />
      }
      onStop={() => void interruptTurn({ environmentId, input: { threadId } })}
      onSend={async (text, attachments) => {
        onError(null)

        const result = await startTurn({
          environmentId,
          input: {
            threadId,
            message: {
              messageId: newMessageId(),
              role: "user",
              text,
              attachments,
            },
            runtimeMode,
            interactionMode: DEFAULT_INTERACTION_MODE,
            createdAt: new Date().toISOString(),
          },
        })

        if (result._tag === "Success") return true

        onError("The message couldn't be sent.")

        return false
      }}
    />
  )
}
