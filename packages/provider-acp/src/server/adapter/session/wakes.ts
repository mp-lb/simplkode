import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import type * as EffectAcpSchema from "@mp-lb/simplkode-effect-acp/compat";
import { parseSessionUpdateEvent } from "../../runtimeModel.ts";
import { backgroundWorkNotification } from "@mp-lb/simplkode-provider-core/server/notification";
import type { ActiveAcpTurn } from "../sessionState.ts";
import { toolStatus } from "../tools.ts";
import {
  acpPostSettleContinuationOfferEvidence,
  acpPostSettleMonitorPromptShouldSuppress,
  acpPostSettleWakeEvidence,
  acpPostSettleWakeShouldBuffer,
} from "../wakes.ts";
import type { AcpSessionInput } from "../adapterContext.ts";
import type { AcpSessionState } from "./state.ts";
import type { AcpSessionBackgroundTasks } from "./backgroundTasks.ts";
import type { AcpSessionBackgroundWork } from "./backgroundWork.ts";
import type { AcpSessionToolOutput } from "./toolOutput.ts";

/**
 * Background results after a prompt settles: buffering wakes and offering the continuation run
 * that reads them.
 */
export const makeAcpSessionWakes = (
  ctx: AcpSessionInput
    & AcpSessionState
    & AcpSessionBackgroundTasks
    & AcpSessionBackgroundWork
    & AcpSessionToolOutput,
) => {
  const {
    activeSessionId,
    activeTurn,
    applyBackgroundTaskMutationRunning,
    backgroundCommandTurn,
    continuationClosed,
    continuationGeneration,
    continuationPermit,
    continuationRequested,
    continuationRequests,
    detachedBackgroundCommands,
    driver,
    emitToolCell,
    endedBackgroundTaskIds,
    flavor,
    handledBackgroundTaskIdsInActiveTurn,
    input,
    lastTurnRoute,
    midTurnUnreportedCompletedTaskIds,
    postSettleContinuationEnabledCell,
    rearmDeferredFinalize,
    runningBackgroundTaskIds,
    setToolOutputText,
    stoppedRunQuarantine,
    suppressPostSettleMonitorPrompt,
    trackRunningBackgroundTools,
    wakeBuffer,
    wakeReports,
  } = ctx;
  const offerContinuationRun = Effect.fnUntraced(function* (_sessionId: string) {
    if (continuationRequests === undefined) {
      return false;
    }
    const pending = yield* continuationPermit.withPermit(
      Effect.gen(function* () {
        if (yield* Ref.get(continuationClosed)) return Option.none();
        if (yield* Ref.get(stoppedRunQuarantine)) return Option.none();
        if (yield* Ref.get(continuationRequested)) return Option.none();
        const route = yield* Ref.get(lastTurnRoute);
        if (route === null) return Option.none();
        yield* Ref.set(continuationRequested, true);
        const generation = yield* Ref.updateAndGet(
          continuationGeneration,
          (value) => value + 1,
        );
        const reports = yield* Ref.modify(wakeReports, ({ reports }) => [
          reports,
          { reports, offered: new Set(reports.keys()) },
        ]);
        return Option.some({ route, generation, reports });
      }),
    );
    if (Option.isNone(pending)) return false;
    const { route, generation, reports } = pending.value;
    const notification = backgroundWorkNotification([...reports.values()]);
    yield* Effect.logInfo("provider.acp-wake-turn-detected", {
      driver,
      providerSessionId: input.providerSessionId,
      threadId: route.threadId,
      providerThreadId: route.providerThreadId,
    });
    yield* continuationRequests.offer({
      threadId: route.threadId,
      providerThreadId: route.providerThreadId,
      driver,
      detail: null,
      ...(notification === null ? {} : { notification }),
      clearIfCurrent: () =>
        continuationPermit.withPermit(
          Effect.gen(function* () {
            if ((yield* Ref.get(continuationGeneration)) === generation) {
              yield* Ref.set(continuationRequested, false);
            }
          }),
        ),
      dispatchIfCurrent: (effect) =>
        continuationPermit.withPermit(
          Effect.gen(function* () {
            const clearIfOwner = Effect.gen(function* () {
              if ((yield* Ref.get(continuationGeneration)) === generation) {
                yield* Ref.set(continuationRequested, false);
              }
            });
            if (yield* Ref.get(stoppedRunQuarantine)) {
              yield* clearIfOwner;
              return Option.none();
            }
            if ((yield* Ref.get(continuationGeneration)) !== generation) {
              return Option.none();
            }
            if (!(yield* Ref.get(continuationRequested))) return Option.none();
            // Retain the dispatch flag until continuation starts so late frames cannot enqueue duplicates.
            const exit = yield* Effect.exit(effect);
            if (Exit.isFailure(exit)) {
              yield* clearIfOwner;
              return yield* Effect.failCause(exit.cause);
            }
            return Option.some(exit.value);
          }),
        ),
    });
    return true;
  });

  const applyLateBackgroundMutation = Effect.fnUntraced(function* (
    sessionId: string,
    mutation: {
      readonly taskId: string;
      readonly status: "running" | "completed" | "failed";
    },
  ) {
    const taskAlreadyEnded = (yield* Ref.get(endedBackgroundTaskIds)).has(mutation.taskId);
    yield* applyBackgroundTaskMutationRunning(mutation);
    if (mutation.status === "running") {
      if (taskAlreadyEnded && acpPostSettleMonitorPromptShouldSuppress(mutation)) {
        yield* Ref.set(suppressPostSettleMonitorPrompt, true);
      }
      return;
    }
    // Only a new terminal may un-suppress output; re-delivery must not revive monitor ACK chatter.
    if (!taskAlreadyEnded) {
      yield* Ref.set(suppressPostSettleMonitorPrompt, false);
    }
    const activeContext = yield* Ref.get(activeTurn);
    if (activeContext !== null && !activeContext.finalized) {
      const handled = yield* Ref.get(handledBackgroundTaskIdsInActiveTurn);
      if (
        !activeContext.promptSettled &&
        !handled.has(mutation.taskId) &&
        activeContext.toolCallIdsByBackgroundTaskId.has(mutation.taskId)
      ) {
        yield* Ref.update(midTurnUnreportedCompletedTaskIds, (current) =>
          new Set(current).add(mutation.taskId),
        );
      }
      return;
    }
    if (
      postSettleContinuationEnabledCell.value &&
      (yield* Ref.get(activeSessionId)) === sessionId &&
      (yield* Ref.get(runningBackgroundTaskIds)).size === 0 &&
      (yield* Ref.get(wakeBuffer)).some((notification) =>
        acpPostSettleContinuationOfferEvidence(notification, flavor),
      )
    ) {
      yield* offerContinuationRun(sessionId);
    }
  });

  // Structured task ends are authoritative, but emitting before prompt
  // settlement marks the result handled and suppresses its continuation.
  const finishRegisteredBackgroundTool = Effect.fnUntraced(function* (mutation: {
    readonly taskId: string;
    readonly status: "completed" | "failed";
    readonly output?: string;
  }) {
    const context = yield* backgroundCommandTurn(mutation.taskId);
    if (context === undefined || !context.promptSettled) return;
    const toolCallId = context.toolCallIdsByBackgroundTaskId.get(mutation.taskId);
    const tool = toolCallId === undefined ? undefined : context.tools.get(toolCallId);
    if (tool === undefined) return;
    const status = toolStatus(tool.status);
    if (
      status !== "pending" &&
      status !== "running" &&
      !context.backgroundCommands.has(mutation.taskId)
    ) {
      return;
    }
    context.awaitingBackgroundHydration.delete(mutation.taskId);
    const finished = { ...tool, status: mutation.status };
    yield* emitToolCell.value(
      context,
      mutation.output === undefined ? finished : setToolOutputText(finished, mutation.output),
      mutation.status,
    );
    yield* rearmDeferredFinalize(context);
  });

  // Output and replays for a detached command land on its row, not in the wake buffer.
  const projectDetachedBackgroundCommand = Effect.fnUntraced(function* (
    notification: EffectAcpSchema.SessionNotification,
    active: ActiveAcpTurn | null,
  ) {
    const update = notification.update;
    if (update.sessionUpdate !== "tool_call" && update.sessionUpdate !== "tool_call_update") {
      return false;
    }
    if (active?.finalized === false && active.tools.has(update.toolCallId)) return false;
    if (notification.sessionId !== (yield* Ref.get(activeSessionId))) return false;
    const owner = [...(yield* Ref.get(detachedBackgroundCommands)).values()].find(
      (turn) => turn.tools.get(update.toolCallId)?.backgroundCommandTaskId !== undefined,
    );
    if (owner === undefined) return false;
    for (const event of parseSessionUpdateEvent(notification).events) {
      if (event._tag === "ToolCallUpdated") yield* emitToolCell.value(owner, event.toolCall);
    }
    return true;
  });

  const bufferPostSettleWake = Effect.fnUntraced(function* (
    notification: EffectAcpSchema.SessionNotification,
  ) {
    if (!postSettleContinuationEnabledCell.value || continuationRequests === undefined) {
      return {
        buffered: false,
        offerContinuation: false,
        stopProcessing: false,
      };
    }
    if (yield* Ref.get(stoppedRunQuarantine)) {
      return {
        buffered: false,
        offerContinuation: false,
        stopProcessing: true,
      };
    }
    const rootSessionId = yield* Ref.get(activeSessionId);
    if (rootSessionId === null || notification.sessionId !== rootSessionId) {
      return {
        buffered: false,
        offerContinuation: false,
        stopProcessing: false,
      };
    }
    if (!acpPostSettleWakeEvidence(notification, flavor)) {
      return {
        buffered: false,
        offerContinuation: false,
        stopProcessing: false,
      };
    }
    const update = notification.update;
    let alreadyHandledToolUpdate = false;
    if (update.sessionUpdate === "tool_call" || update.sessionUpdate === "tool_call_update") {
      yield* trackRunningBackgroundTools(notification);
      // Long-timeout get_command_or_subagent_output consumption ends with TaskOutput alone.
      for (const event of parseSessionUpdateEvent(notification).events) {
        if (event._tag !== "ToolCallUpdated") continue;
        const toolCall = flavor.normalizeToolCall?.(event.toolCall) ?? event.toolCall;
        const toolTaskId = flavor.extractBackgroundTaskId?.(toolCall);
        if (
          toolTaskId !== undefined &&
          (yield* Ref.get(handledBackgroundTaskIdsInActiveTurn)).has(toolTaskId)
        ) {
          alreadyHandledToolUpdate = true;
        }
        if (flavor.extractBackgroundTaskCompletion !== undefined) {
          for (const completion of flavor.extractBackgroundTaskCompletion(toolCall)) {
            alreadyHandledToolUpdate =
              alreadyHandledToolUpdate ||
              (yield* Ref.get(handledBackgroundTaskIdsInActiveTurn)).has(completion.taskId);
            yield* applyBackgroundTaskMutationRunning(completion);
          }
        }
      }
    }
    const backgroundWorkRunning = (yield* Ref.get(runningBackgroundTaskIds)).size > 0;
    const handledInTurnCount = (yield* Ref.get(handledBackgroundTaskIdsInActiveTurn)).size;
    // Chunks carry no task id: while an unpolled completion awaits its report, keep them.
    const isInTurnHandledAgentChatter =
      handledInTurnCount > 0 &&
      (yield* Ref.get(midTurnUnreportedCompletedTaskIds)).size === 0 &&
      (update.sessionUpdate === "agent_message_chunk" ||
        update.sessionUpdate === "agent_thought_chunk");
    // Grok re-prompts for each post-settle monitor event; retaining them would replay the whole burst.
    let buffered = false;
    if (
      !alreadyHandledToolUpdate &&
      !isInTurnHandledAgentChatter &&
      acpPostSettleWakeShouldBuffer(notification, backgroundWorkRunning)
    ) {
      yield* Ref.update(wakeBuffer, (current) => [...current, notification]);
      buffered = true;
    }
    if (!acpPostSettleContinuationOfferEvidence(notification, flavor)) {
      return {
        buffered,
        offerContinuation: false,
        stopProcessing: true,
      };
    }
    if (backgroundWorkRunning) {
      return {
        buffered,
        offerContinuation: false,
        stopProcessing: true,
      };
    }
    if (alreadyHandledToolUpdate) {
      if (!(yield* Ref.get(continuationRequested))) {
        yield* Ref.set(wakeBuffer, []);
      }
      return {
        buffered,
        offerContinuation: false,
        stopProcessing: true,
      };
    }
    // Preserve wake frames for other tasks until their completion offers.
    if (isInTurnHandledAgentChatter) {
      return {
        buffered,
        offerContinuation: false,
        stopProcessing: true,
      };
    }
    return {
      buffered,
      offerContinuation: true,
      stopProcessing: true,
    };
  });
  return {
    offerContinuationRun,
    applyLateBackgroundMutation,
    finishRegisteredBackgroundTool,
    projectDetachedBackgroundCommand,
    bufferPostSettleWake,
  };
};

export type AcpSessionWakes = ReturnType<typeof makeAcpSessionWakes>;
