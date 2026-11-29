import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type {
  OrchestrationV2Command,
  OrchestrationV2DomainEvent,
  OrchestrationV2ServerCommand,
  RunId,
} from "@mp-lb/simplcode-contracts";
import type {
  OrchestrationEffectRequestV2,
  PendingOrchestrationEffectV2,
} from "../effects/EffectOutbox.ts";
import { OrchestratorDispatchError, type OrchestratorV2Error } from "./OrchestratorErrors.ts";
import { commandThreadId } from "./commandThreadId.ts";
import type { OrchestratorContext } from "./orchestratorContext.ts";
import type { DelegatedCompletionDelivery } from "../subagents/delegatedCompletionDelivery.ts";
import type { QueueCommands } from "../runs/queueCommands.ts";
import type { ThreadCommands } from "../threads/threadCommands.ts";
import type { SubagentStopping } from "../subagents/subagentStopping.ts";
import type { RunInterruptCommands } from "../runs/runInterruptCommands.ts";
import type { ThreadStop } from "../threads/threadStop.ts";
import type { Steering } from "../runs/steering.ts";
import type { MessageDispatch } from "../runs/messageDispatch.ts";
import type { DelegatedTaskCommands } from "../subagents/delegatedTaskCommands.ts";
import type { RuntimeRequestCommands } from "../runtimeRequests/runtimeRequestCommands.ts";
import type { CheckpointCommands } from "../checkpoints/checkpointCommands.ts";
import type { CommandOutcome } from "./Orchestrator.ts";

// A later command for the first message would leave the new thread committed with no run,
// and every client would show it idle until that command landed.
function threadCreateInitialMessage(
  command: Extract<OrchestrationV2Command, { readonly type: "thread.create" }>,
): Extract<OrchestrationV2Command, { readonly type: "message.dispatch" }> | undefined {
  if (command.initialMessage === undefined) return undefined;
  return {
    ...command.initialMessage,
    type: "message.dispatch",
    commandId: command.commandId,
    threadId: command.threadId,
    modelSelection: command.modelSelection,
    dispatchMode: { type: "start_immediately" },
    createdBy: command.createdBy,
    creationSource: command.creationSource,
  };
}

/**
 * Routes each command to the handler for its concern and collects the events and effects it
 * produces.
 */
export const makeCommandRouter = (
  ctx: OrchestratorContext &
    DelegatedCompletionDelivery &
    QueueCommands &
    ThreadCommands &
    SubagentStopping &
    RunInterruptCommands &
    ThreadStop &
    Steering &
    MessageDispatch &
    DelegatedTaskCommands &
    RuntimeRequestCommands &
    CheckpointCommands,
) => {
  const {
    cancelOrphansForHeldStop,
    dispatchBackgroundWorkSettle,
    dispatchCheckpointRollback,
    dispatchCheckpointRollbackFail,
    dispatchDelegatedTaskCompletionDeliveryResolution,
    dispatchDelegatedTaskRequest,
    dispatchDelegatedTaskWakePolicy,
    dispatchInterruptUnresponsive,
    dispatchMessage,
    dispatchNotificationAccepted,
    dispatchProviderSessionDetach,
    dispatchQueueResume,
    dispatchQueuedMessagePromoteToSteer,
    dispatchQueuedRunCancel,
    dispatchQueuedRunEdit,
    dispatchQueuedRunReorder,
    dispatchRunInterrupt,
    dispatchRunOutputSubmit,
    dispatchRuntimeRequestDeliveryFail,
    dispatchRuntimeRequestRespond,
    dispatchSubagentStop,
    dispatchThreadCreate,
    dispatchThreadDelete,
    dispatchThreadMutation,
    dispatchThreadStop,
    dispatchThreadUserInputDismiss,
    mapDispatchError,
    recordSubagentFollowup,
    refuseNativeSubagentMessage,
  } = ctx;
  const dispatchUnsupported = (command: OrchestrationV2ServerCommand) =>
    Effect.fail(
      new OrchestratorDispatchError({
        commandId: command.commandId,
        commandType: command.type,
      }),
    );

  const dispatchOnce = Effect.fn("orchestrationV2.dispatch.once")(function* (
    command: OrchestrationV2ServerCommand,
  ): Effect.fn.Return<CommandOutcome, OrchestratorV2Error> {
    yield* Effect.annotateCurrentSpan({
      "orchestration_v2.command_id": command.commandId,
      "orchestration_v2.command_type": command.type,
      "orchestration_v2.thread_id": commandThreadId(command),
    });

    const events = yield* Ref.make<Array<OrchestrationV2DomainEvent>>([]);
    const effects = yield* Ref.make<Array<PendingOrchestrationEffectV2>>([]);
    let cancelUnsettledEffects:
      | {
          readonly effectTypes: ReadonlyArray<OrchestrationEffectRequestV2["type"]>;
          readonly reason: string;
        }
      | undefined;
    let updateDelegatedCompletionOnlyRunId: RunId | undefined;
    switch (command.type) {
      case "thread.create": {
        yield* dispatchThreadCreate(command, events);
        const initialMessage = threadCreateInitialMessage(command);
        if (initialMessage !== undefined) {
          cancelUnsettledEffects = yield* dispatchMessage(initialMessage, events, effects);
        }
        break;
      }
      case "thread.delete":
        return yield* dispatchThreadDelete(command);
      case "thread.archive":
      case "thread.unarchive":
        yield* dispatchThreadMutation(command, events, effects);
        break;
      case "thread.title.regeneration.complete":
      case "thread.runtime-mode.set":
      case "thread.model-selection.set":
      case "provider.switch":
        yield* dispatchThreadMutation(command, events, effects);
        break;
      case "thread.metadata.update":
        yield* dispatchThreadMutation(command, events, effects);
        break;
      case "provider-session.detach":
        yield* dispatchProviderSessionDetach(command, events, effects);
        break;
      case "message.dispatch": {
        yield* refuseNativeSubagentMessage(command);
        cancelUnsettledEffects = yield* dispatchMessage(command, events, effects);
        yield* recordSubagentFollowup(command, events).pipe(mapDispatchError(command));
        break;
      }
      case "notification.delivery.accept":
        updateDelegatedCompletionOnlyRunId = yield* dispatchNotificationAccepted(command, events);
        break;
      case "runtime-request.respond":
        yield* dispatchRuntimeRequestRespond(command, events, effects);
        break;
      case "thread.user-input.dismiss":
        yield* dispatchThreadUserInputDismiss(command, events, effects);
        break;
      case "subagent.stop":
        yield* dispatchSubagentStop(command, events, effects);
        break;
      case "run.interrupt":
        cancelUnsettledEffects = yield* dispatchRunInterrupt(command, events, effects);
        if (command.holdQueue === true) {
          yield* cancelOrphansForHeldStop(command, events, effects);
        }
        break;
      case "thread.stop":
        cancelUnsettledEffects = yield* dispatchThreadStop(command, events, effects);
        break;
      case "queued-message.promote-to-steer":
        cancelUnsettledEffects = yield* dispatchQueuedMessagePromoteToSteer(
          command,
          events,
          effects,
        );
        break;
      case "queued-run.start":
      case "queue.resume":
        yield* dispatchQueueResume(command, events);
        break;
      case "queued-run.reorder":
        yield* dispatchQueuedRunReorder(command, events);
        break;
      case "queued-run.cancel":
        yield* dispatchQueuedRunCancel(command, events);
        break;
      case "queued-run.edit":
        yield* dispatchQueuedRunEdit(command, events, effects);
        break;
      case "run.output.submit":
        yield* dispatchRunOutputSubmit(command, events);
        break;
      case "checkpoint.rollback":
        yield* dispatchCheckpointRollback(command, events, effects);
        break;
      case "checkpoint.rollback.fail":
        yield* dispatchCheckpointRollbackFail(command, events);
        break;
      case "runtime-request.delivery.fail":
        yield* dispatchRuntimeRequestDeliveryFail(command, events);
        break;
      case "thread.background-work.settle":
        yield* dispatchBackgroundWorkSettle(command, events, effects);
        break;
      case "thread.interrupt.unresponsive":
        yield* dispatchInterruptUnresponsive(command, events);
        break;
      case "delegated_task.request":
        yield* dispatchDelegatedTaskRequest(command, events, effects);
        break;
      case "delegated_task.wake-policy":
        updateDelegatedCompletionOnlyRunId = yield* dispatchDelegatedTaskWakePolicy(
          command,
          events,
        );
        break;
      case "delegated_task.completion-delivery.acknowledge":
      case "delegated_task.completion-delivery.dispose":
        updateDelegatedCompletionOnlyRunId =
          yield* dispatchDelegatedTaskCompletionDeliveryResolution(command, events);
        break;
      default:
        return yield* dispatchUnsupported(command);
    }
    return {
      events: yield* Ref.get(events),
      effects: yield* Ref.get(effects),
      ...(cancelUnsettledEffects === undefined ? {} : { cancelUnsettledEffects }),
      ...(updateDelegatedCompletionOnlyRunId === undefined
        ? {}
        : { updateDelegatedCompletionOnlyRunId }),
    };
  });
  return { dispatchUnsupported, dispatchOnce };
};

export type CommandRouter = ReturnType<typeof makeCommandRouter>;
