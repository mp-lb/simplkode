import type {
  ChatAttachment,
  EnvironmentId,
  ModelSelection,
  RuntimeMode,
} from "@mp-lb/simplcode-contracts"
import * as Cause from "effect/Cause"
import { useAtomCommand } from "~/state/use-atom-command"
import { useOrchestrationCommand } from "~/state/use-orchestration-command"
import { projectEnvironment } from "~/state/projects"
import { threadEnvironment } from "~/state/threads"
import { newMessageId, newThreadId } from "~/lib/utils"
import { DEFAULT_INTERACTION_MODE } from "~/types"

/**
 * Starts a session in a folder with its first message. Sessions have no
 * project of their own: each runs in the server's scratch project, with the
 * folder as its workspace (T3 Code's existing-worktree strategy).
 */
export function useStartSession() {
  const openScratch = useAtomCommand(projectEnvironment.openScratch, {
    reportFailure: false,
  })
  const startTurn = useOrchestrationCommand(threadEnvironment.startTurn, {
    reportFailure: false,
  })

  return async (input: {
    environmentId: EnvironmentId
    folder: string
    text: string
    attachments: ChatAttachment[]
    modelSelection: ModelSelection
    runtimeMode: RuntimeMode
  }) => {
    const scratch = await openScratch({
      environmentId: input.environmentId,
      input: {},
    })

    if (scratch._tag !== "Success")
      throw new Error(
        `The local server couldn't open a project for sessions: ${describeFailure(scratch.cause)}`
      )

    const { modelSelection, runtimeMode } = input
    const threadId = newThreadId()
    const createdAt = new Date().toISOString()
    const title =
      input.text.split("\n")[0]!.slice(0, 80) ||
      input.attachments[0]?.name ||
      "New session"
    const result = await startTurn({
      environmentId: input.environmentId,
      input: {
        threadId,
        message: {
          messageId: newMessageId(),
          role: "user",
          text: input.text,
          attachments: input.attachments,
        },
        modelSelection,
        titleSeed: title,
        runtimeMode,
        interactionMode: DEFAULT_INTERACTION_MODE,
        bootstrap: {
          createThread: {
            projectId: scratch.value.id,
            title,
            modelSelection,
            runtimeMode,
            interactionMode: DEFAULT_INTERACTION_MODE,
            branch: null,
            worktreePath: input.folder,
            createdAt,
          },
        },
        createdAt,
      },
    })

    if (result._tag !== "Success")
      throw new Error(
        `The session couldn't start: ${describeFailure(result.cause)}`
      )

    return threadId
  }
}

const describeFailure = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause)

  return error instanceof Error ? error.message : String(error)
}
