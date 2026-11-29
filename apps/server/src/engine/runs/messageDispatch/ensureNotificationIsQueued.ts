import * as Effect from "effect/Effect";
import { OrchestratorDispatchError } from "../../commands/OrchestratorErrors.ts";
import type { DispatchMode, MessageDispatchCommand } from "./types.ts";

/** Notifications must be server- or provider-created queued messages. */
export const ensureNotificationIsQueued = Effect.fnUntraced(function* (
  command: MessageDispatchCommand,
  dispatchMode: DispatchMode,
) {
  if (
    command.notification !== undefined &&
    (command.createdBy !== "agent" ||
      (command.creationSource !== "server" && command.creationSource !== "provider") ||
      (dispatchMode.type !== "queue_after_active" &&
        !(
          command.restartContinuationOfRunId !== undefined &&
          dispatchMode.type === "start_immediately"
        )))
  ) {
    return yield* new OrchestratorDispatchError({
      commandId: command.commandId,
      commandType: command.type,
      cause: "Notifications must be server- or provider-created queued messages.",
    });
  }
});
