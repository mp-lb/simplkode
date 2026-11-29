import type { ThreadProjection } from "@mp-lb/simplcode-contracts";
import { isActiveRun } from "../../commands/CommandPolicy.ts";
import type { MessageDispatchCommand } from "./types.ts";

// A run the thread queues for itself continues the task of the run that sent it.
export const continuedDelegatedTaskId = (
  command: MessageDispatchCommand,
  projection: ThreadProjection,
) =>
  projection.runs.find((run) =>
    command.restartContinuationOfRunId === undefined
      ? command.senderThreadId === command.threadId && isActiveRun(run)
      : run.id === command.restartContinuationOfRunId,
  )?.delegatedTaskId;
