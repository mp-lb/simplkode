import * as Effect from "effect/Effect";
import type { ConversationMessage, ThreadProjection } from "@mp-lb/simplcode-contracts";
import { isUndeliveredMailboxSteer } from "../../subagents/NotificationMailbox.ts";
import { OrchestratorDispatchError } from "../../commands/OrchestratorErrors.ts";
import type { DispatchMode, MessageDispatchCommand } from "./types.ts";

/** Checks a delegated task's result delivery is still due, and returns what the message carries. */
export const resolveDelegatedCompletion = Effect.fnUntraced(function* (
  command: MessageDispatchCommand,
  projection: ThreadProjection,
  dispatchMode: DispatchMode,
) {
  let delegatedCompletion: ConversationMessage["delegatedCompletion"] | undefined;
  if (command.delegatedCompletion !== undefined) {
    const requestedCompletion = command.delegatedCompletion;
    if (
      command.createdBy !== "agent" ||
      command.creationSource !== "server" ||
      dispatchMode.type !== "queue_after_active"
    ) {
      return yield* new OrchestratorDispatchError({
        commandId: command.commandId,
        commandType: command.type,
        cause: "Delegated completion delivery must be a server-created queued message.",
      });
    }
    const parentRun = projection.runs.find(
      (candidate) => candidate.id === requestedCompletion.parentRunId,
    );
    const delivery = parentRun?.delegatedCompletion?.delivery;
    if (
      parentRun?.delegatedCompletion?.disposition !== "open" ||
      delivery === null ||
      delivery === undefined ||
      delivery.generation !== requestedCompletion.generation ||
      delivery.messageId !== command.messageId ||
      (projection.messages.some((candidate) => candidate.id === command.messageId) &&
        command.steerFollowUpOfRunId === undefined &&
        !isUndeliveredMailboxSteer(projection, command.messageId))
    ) {
      return yield* new OrchestratorDispatchError({
        commandId: command.commandId,
        commandType: command.type,
        cause: "Delegated completion delivery is no longer dispatchable.",
      });
    }
    delegatedCompletion = {
      parentRunId: requestedCompletion.parentRunId,
      generation: delivery.generation,
      taskIds: delivery.taskIds,
    };
  }
  return delegatedCompletion;
});
