import type * as Effect from "effect/Effect";
import { CommandId } from "@mp-lb/simplcode-contracts";
import * as RunExecutionService from "../RunExecutionService.ts";
import type { TurnStartContext } from "../turnStartContext.ts";
import type { TurnStartRunControls } from "../turnStartRunControls.ts";
import type { RunningRecords } from "./buildRunningRecords.ts";
import type { Conversation } from "./conversationBefore.ts";
import type { makePrepareHandoffDelivery } from "./prepareHandoffDelivery.ts";
import type { TurnContext } from "./resolveTurnContext.ts";
import type { TurnStart } from "./turnStartState.ts";

type HandoffDelivery = Effect.Success<
  ReturnType<ReturnType<typeof makePrepareHandoffDelivery>>
>;

/**
 * Hands the running turn to run execution, on a session that delivers pending context with its
 * first prompt. Returns run execution's turn, for the caller to run.
 */
export const makeHandToRunExecution = (ctx: TurnStartContext & TurnStartRunControls) => {
  const { makeDeliverySession, runExecution } = ctx;
  return (
    turnStart: TurnStart,
    context: TurnContext,
    running: RunningRecords,
    delivery: HandoffDelivery,
    conversation: Conversation | undefined,
  ) => {
    const { projection, run, providerThread, providerSessionId, message } = turnStart;
    const { checkpointScope, attempt, providerMessage } = turnStart;
    const { manualResume, unsentResumeMessage } = turnStart;
    const { session, runControls, resolvedRuntimePolicy, userText } = turnStart;
    const { carriesPendingContext } = context;
    const { sameNativeThread, acceptedAttempts, nativeInputRunIds, legacyInputRunIds } =
      context.handoffContext;
    const { runningProviderThread, runningRun, runningAttempt, runningRootNode } = running;
    const { startWithHandoffs, loadDroppedInlineHandoffs } = delivery;
    // Delegated (app_owned) children run their own runs; routing them here ingests their items twice.
    const routableSubagents = projection.subagents.filter(
      (subagent) =>
        subagent.origin === "provider_native" &&
        RunExecutionService.canRouteRelatedSubagent(subagent.status),
    );
    const deliverySession = carriesPendingContext
      ? makeDeliverySession(session, startWithHandoffs)
      : session;
    return runExecution.startRootRun({
      commandId: CommandId.make(`command:effect:provider-turn.start:${run.id}`),
      appThread: projection.thread,
      providerSessionId,
      session: deliverySession,
      run: runningRun,
      rootNode: runningRootNode,
      checkpointScope,
      providerThread: runningProviderThread,
      attempt: runningAttempt,
      attemptId: attempt.id,
      loadInheritedBackgroundTurnItems: runControls.loadInheritedBackgroundTurnItems,
      relatedThreadIds: routableSubagents.flatMap((subagent) =>
        subagent.childThreadId === null ? [] : [subagent.childThreadId],
      ),
      relatedProviderThreadIds: routableSubagents.flatMap((subagent) =>
        subagent.providerThreadId === null ? [] : [subagent.providerThreadId],
      ),
      providerTurnOrdinal:
        Math.max(
          0,
          ...projection.providerTurns
            .filter((turn) => turn.providerThreadId === providerThread.id)
            .map((turn) => turn.ordinal),
        ) + 1,
      resume: manualResume && unsentResumeMessage === undefined,
      nativeThreadHasTurns:
        nativeInputRunIds.size > 0 ||
        (legacyInputRunIds.size > 0 &&
          sameNativeThread &&
          !acceptedAttempts.some((source) => source.nativeThreadId !== undefined)),
      shouldStartProviderTurn: runControls.shouldStartProviderTurn,
      shouldFinalizeRun: runControls.shouldFinalizeRun,
      hasUnpairedRunInterruptRequest: runControls.hasUnpairedRunInterruptRequest,
      loadRunInterruptReason: runControls.loadRunInterruptReason,
      loadDroppedInlineHandoffs,
      loadUnsettledWork: runControls.loadUnsettledWork,
      message: {
        messageId: message.id,
        text: userText,
        attachments: providerMessage.attachments,
        createdBy: message.createdBy,
        creationSource: message.creationSource,
        ...(message.scheduledTaskId === undefined
          ? {}
          : { scheduledTaskId: message.scheduledTaskId }),
        ...(message.senderThreadId === undefined
          ? {}
          : { senderThreadId: message.senderThreadId }),
      },
      modelSelection: run.modelSelection,
      runtimePolicy: resolvedRuntimePolicy,
      ...(conversation === undefined ? {} : { conversation }),
    });
  };
};
