import * as Clock from "effect/Clock";
import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Ref from "effect/Ref";
import type {
  ProviderFailure,
  ProviderThread,
  ProviderTurn,
  ThreadId,
} from "@mp-lb/simplcode-contracts";
import type { AcpToolCallState } from "../../runtimeModel.ts";
import { makeProviderFailure } from "@mp-lb/simplcode-provider-core/server/failure";
import type { ActiveAcpTurn } from "../sessionState.ts";
import {
  acpSubagentHasPendingBackgroundWork,
  acpSubagentStatusBlocksTurnSettlement,
} from "../subagents.ts";
import { toolStatus } from "../tools.ts";
import { isCompactCommand, isCompactionMessage } from "../prompts.ts";
import {
  acpCompletedTurnShouldTerminalizeTool,
  acpPostSettleContinuationOfferEvidence,
} from "../wakes.ts";
import { acpPerTurnPromptUsage } from "../tokenUsage.ts";
import type { AcpSessionInput } from "../adapterContext.ts";
import type { AcpSessionIds } from "./ids.ts";
import type { AcpSessionState } from "./state.ts";
import type { AcpSessionConfiguration } from "./configuration.ts";
import type { AcpSessionBackgroundTasks } from "./backgroundTasks.ts";
import type { AcpSessionEvents } from "./events.ts";
import type { AcpSessionSubagentTranscripts } from "./subagentTranscripts.ts";
import type { AcpSessionSubagents } from "./subagents.ts";
import type { AcpSessionBackgroundWork } from "./backgroundWork.ts";
import type { AcpSessionWakes } from "./wakes.ts";
import type { AcpSessionAssistantText } from "./assistantText.ts";
import type { AcpSessionNativeChildren } from "./nativeChildren.ts";

/** Finalizing turns: ending their open items and reporting the turn. */
export const makeAcpSessionTurns = (
  ctx: AcpSessionInput
    & AcpSessionIds
    & AcpSessionState
    & AcpSessionConfiguration
    & AcpSessionBackgroundTasks
    & AcpSessionEvents
    & AcpSessionSubagentTranscripts
    & AcpSessionSubagents
    & AcpSessionBackgroundWork
    & AcpSessionWakes
    & AcpSessionAssistantText
    & AcpSessionNativeChildren,
) => {
  const {
    activeSelection,
    activeSessionId,
    activeTurn,
    carryoverSubagents,
    closeTextStreams,
    compactsContext,
    configuredModes,
    contextUsageBySessionId,
    continuationGeneration,
    continuationPermit,
    continuationRequested,
    detachBackgroundCommands,
    detachedBackgroundCommands,
    driver,
    emitProviderEvent,
    emitProviderRetry,
    emitSubagent,
    emitToolCell,
    extractSubagentUpdate,
    flavor,
    flushPendingSubagentAssistant,
    followsAgentWorkStateCell,
    hasDeferredBackgroundWork,
    hasWorkingDescendant,
    idAllocator,
    input,
    lastTurnRoute,
    markSessionCompacted,
    midTurnUnreportedCompletedTaskIds,
    noWakeReports,
    offerContinuationRun,
    options,
    postSettleContinuationEnabledCell,
    providerThreadByNativeSessionId,
    readModes,
    resolveItemOrdinal,
    runningBackgroundTaskIds,
    sessionScope,
    steerInjections,
    stopSubagentTranscriptFollower,
    stoppedRunQuarantine,
    terminalizeSubagentTools,
    textEmissionPermit,
    wakeBuffer,
    wakeReports,
  } = ctx;
  const providerTurnPayload = (
    context: ActiveAcpTurn,
    status: ProviderTurn["status"],
    completedAt: DateTime.Utc | null,
  ): ProviderTurn => ({
    id: context.providerTurnId,
    providerThreadId: context.input.providerThread.id,
    nodeId: context.input.rootNodeId,
    runAttemptId: context.input.attemptId,
    nativeTurnRef: { driver, nativeId: context.nativeTurnId, strength: "weak" },
    ordinal: context.input.providerTurnOrdinal,
    status,
    startedAt: context.startedAt,
    completedAt,
    ...(status === "running" || status === "pending"
      ? {}
      : {
          // The prompt tap only captures usage for flavors that declared
          // per-turn counters, so undeclared agents stay unavailable here.
          turnTokenUsage: acpPerTurnPromptUsage(
            context.promptUsage,
            context.subagents.size > 0,
            status,
            flavor.geminiPromptUsage,
          ),
        }),
  });

  const terminalizeOpenRunOwnedItems = Effect.fnUntraced(function* (
    context: ActiveAcpTurn,
    options: { readonly terminalizeSubagents: boolean },
  ) {
    for (const tool of context.tools.values()) {
      const status = toolStatus(tool.status);
      if (status === "pending" || status === "running" || status === "waiting") {
        yield* emitToolCell.value(context, tool, "interrupted");
      }
    }
    if (!options.terminalizeSubagents) return;
    for (const subagent of context.subagents.values()) {
      yield* terminalizeSubagentTools(subagent);
      if (subagent.task.status !== "running" && subagent.task.status !== "pending") {
        continue;
      }
      yield* emitSubagent(context, {
        nativeTaskId: subagent.task.nativeTaskRef?.nativeId ?? subagent.task.id,
        prompt: subagent.task.prompt,
        title: subagent.task.title,
        model: subagent.task.model,
        status: "interrupted",
        childSessionId: subagent.childSessionId,
        result: subagent.task.result,
        suppressNormalTool: true,
      });
    }
  });

  const terminalizeOpenForegroundTools = Effect.fnUntraced(function* (
    context: ActiveAcpTurn,
    status: "completed" | "failed" = "completed",
    options?: { readonly unstartedOnly?: boolean },
  ) {
    for (const tool of context.tools.values()) {
      if (!acpCompletedTurnShouldTerminalizeTool(tool, { ...flavor, extractSubagentUpdate }))
        continue;
      if (options?.unstartedOnly === true && tool.status !== "pending") continue;
      yield* emitToolCell.value(context, tool, status);
    }
  });

  /**
   * `cancelAfterPromptStarts`: waits until the agent started the prompt or the
   * bound passed since `session/prompt` (since Stop, if none was sent). False
   * when the prompt settled first, so there is nothing to cancel.
   */
  const promptStillRunsAfterHold = Effect.fnUntraced(function* (context: ActiveAcpTurn) {
    const hold = flavor.cancelAfterPromptStarts;
    if (hold === undefined) return true;
    if (yield* Deferred.isDone(context.promptStarted)) return true;
    yield* options.testHooks?.onCancelHeld?.() ?? Effect.void;
    const boundPassed = Effect.gen(function* () {
      const now = yield* Clock.currentTimeMillis;
      const elapsed = now - (context.promptSentAt ?? now);
      yield* Effect.sleep(
        Duration.millis(Math.max(0, Duration.toMillis(hold.bound) - elapsed)),
      );
    });
    return yield* Effect.raceFirst(
      Effect.raceFirst(Deferred.await(context.promptStarted), boundPassed).pipe(
        Effect.as(true),
      ),
      Deferred.await(context.completed).pipe(Effect.as(false)),
    );
  });
  const quarantineStoppedRun = Effect.fnUntraced(function* () {
    yield* continuationPermit.withPermit(
      Effect.gen(function* () {
        yield* Ref.update(continuationGeneration, (value) => value + 1);
        yield* Ref.set(stoppedRunQuarantine, true);
        yield* Ref.set(wakeBuffer, []);
        yield* Ref.set(wakeReports, noWakeReports);
        yield* Ref.set(continuationRequested, false);
        yield* Ref.set(runningBackgroundTaskIds, new Set());
        yield* Ref.set(detachedBackgroundCommands, new Map());
        yield* Ref.set(midTurnUnreportedCompletedTaskIds, new Set());
        const previousCarryover = yield* Ref.getAndSet(carryoverSubagents, null);
        if (previousCarryover !== null) {
          yield* Effect.forEach(previousCarryover.subagents, stopSubagentTranscriptFollower, {
            discard: true,
          });
        }
        yield* Ref.set(lastTurnRoute, null);
      }),
    );
  });

  // Re-applying the thread's mode would undo a deliberate exit, such as leaving plan mode once
  // the plan was approved. Report it instead, so picking the old mode again is a real change.
  const reportAgentModeChanges = Effect.fnUntraced(function* (threadId: ThreadId) {
    const selection = yield* Ref.get(activeSelection);
    if (selection === null || selection.options === undefined) return;
    const configured = yield* Ref.get(configuredModes);
    const live = yield* readModes;
    const changes: Array<{ id: string; from: string; to: string }> = [];
    const options = selection.options.map((option) => {
      const value = live.get(option.id);
      if (
        value === undefined ||
        typeof option.value !== "string" ||
        value === configured.get(option.id) ||
        value === option.value
      ) {
        return option;
      }
      changes.push({ id: option.id, from: option.value, to: value });
      return { ...option, value };
    });
    if (changes.length === 0) return;
    yield* Ref.set(activeSelection, { ...selection, options });
    yield* Ref.set(configuredModes, live);
    yield* emitProviderEvent({
      type: "thread_model_selection.updated",
      driver,
      threadId,
      instanceId: selection.instanceId,
      changes,
    });
  });

  const finalizeTurn = Effect.fnUntraced(function* (
    context: ActiveAcpTurn,
    status: "completed" | "interrupted" | "failed" | "cancelled",
    failure?: ProviderFailure,
    options?: {
      readonly childTurnsContinue?: boolean;
      readonly threadDisposition?: "reusable" | "broken";
    },
  ): Effect.fn.Return<void> {
    if (context.finalized) return;
    const settledStatus = context.interrupted ? "interrupted" : status;
    const threadDisposition = options?.threadDisposition ?? "reusable";
    context.finalizedStatus = settledStatus;
    context.finalized = true;
    const watchdog = context.inactivityWatchdog;
    context.inactivityWatchdog = undefined;
    if (watchdog !== undefined) {
      yield* Fiber.interrupt(watchdog).pipe(Effect.forkDetach, Effect.asVoid);
    }
    const directStopQuarantine = yield* Ref.get(stoppedRunQuarantine);
    if (flavor.subagentsIdleOnTurnCompletion === true) {
      for (const subagent of context.subagents.values()) {
        if (!acpSubagentStatusBlocksTurnSettlement(subagent.task.status)) continue;
        yield* emitSubagent(context, {
          nativeTaskId: subagent.task.nativeTaskRef?.nativeId ?? subagent.task.id,
          prompt: subagent.task.prompt,
          title: subagent.task.title,
          model: subagent.task.model,
          status: settledStatus === "completed" ? "idle" : settledStatus,
          childSessionId: subagent.childSessionId,
          result: null,
        });
      }
    }
    if (settledStatus === "completed") {
      yield* terminalizeOpenForegroundTools(context);
    } else if (settledStatus === "interrupted") {
      yield* terminalizeOpenRunOwnedItems(context, {
        terminalizeSubagents: directStopQuarantine,
      });
    }
    yield* closeTextStreams(context);
    // Ingestion may stop at turn.terminal, before a delayed flush would run.
    yield* textEmissionPermit.withPermit(
      Effect.forEach(context.subagents.values(), flushPendingSubagentAssistant, {
        discard: true,
      }),
    );
    if (settledStatus !== "failed") {
      yield* emitProviderRetry(context, settledStatus);
    }
    if (
      compactsContext &&
      isCompactCommand(context.input.message) &&
      settledStatus === "completed"
    ) {
      yield* markSessionCompacted(context.nativeThreadId);
    }
    const now = yield* DateTime.now;
    if (
      compactsContext &&
      isCompactionMessage(context.input.message) &&
      settledStatus === "completed" &&
      !context.tools.keys().some((id) => id.startsWith("acp-compaction:"))
    ) {
      context.contextUsage = null;
      yield* Ref.update(contextUsageBySessionId, (current) => {
        const updated = new Map(current);
        updated.delete(context.nativeThreadId);
        return updated;
      });
      const nativeItemId = `${context.nativeTurnId}:compaction`;
      yield* emitProviderEvent({
        type: "turn_item.updated",
        driver,
        turnItem: {
          id: idAllocator.derive.turnItemFromProviderItem({ driver, nativeItemId }),
          threadId: context.input.threadId,
          runId: context.input.runId,
          nodeId: context.input.rootNodeId,
          providerThreadId: context.input.providerThread.id,
          providerTurnId: context.providerTurnId,
          nativeItemRef: { driver, nativeId: nativeItemId, strength: "weak" },
          parentItemId: null,
          ordinal: yield* resolveItemOrdinal(context, nativeItemId),
          type: "compaction",
          driver,
          status: "completed",
          title: "Context compacted",
          startedAt: context.startedAt,
          completedAt: now,
          updatedAt: now,
        },
      });
    }
    yield* reportAgentModeChanges(context.input.threadId);
    const turn = providerTurnPayload(context, settledStatus, now);
    yield* emitProviderEvent({
      type: "provider_turn.updated",
      driver,
      threadId: context.input.threadId,
      providerTurn: turn,
    });
    const updatedProviderThread: ProviderThread = {
      ...context.input.providerThread,
      providerSessionId: input.providerSessionId,
      status: threadDisposition === "broken" ? "error" : "active",
      lastRunOrdinal: context.input.runOrdinal,
      firstRunOrdinal:
        context.input.providerThread.firstRunOrdinal ?? context.input.runOrdinal,
      contextUsage: context.contextUsage,
      nativeMetadata: context.nativeMetadata,
      updatedAt: now,
    };
    yield* Ref.update(providerThreadByNativeSessionId, (current) =>
      new Map(current).set(context.nativeThreadId, updatedProviderThread),
    );
    yield* emitProviderEvent({
      type: "provider_thread.updated",
      driver,
      providerThread: updatedProviderThread,
    });
    const rootSessionId = yield* Ref.get(activeSessionId);
    const childTurnsContinue =
      settledStatus === "failed" &&
      (options?.childTurnsContinue === true ||
        (followsAgentWorkStateCell.value &&
          rootSessionId !== null &&
          hasWorkingDescendant(rootSessionId)));
    yield* emitProviderEvent(
      settledStatus === "failed"
        ? {
            type: "turn.terminal",
            driver,
            providerThreadId: context.input.providerThread.id,
            providerTurnId: context.providerTurnId,
            runOrdinal: context.input.runOrdinal,
            failureItemOrdinal: yield* resolveItemOrdinal(
              context,
              `terminal-failure:${context.providerTurnId}`,
            ),
            status: settledStatus,
            ...(childTurnsContinue ? { childTurnsContinue: true } : {}),
            failure: failure ?? makeProviderFailure({ class: "provider_error" }),
            ...(context.providerRetry === undefined
              ? {}
              : {
                  retry: context.providerRetry.retry,
                  retryStartedAt: context.providerRetry.startedAt,
                }),
            threadDisposition,
          }
        : {
            type: "turn.terminal",
            driver,
            providerThreadId: context.input.providerThread.id,
            providerTurnId: context.providerTurnId,
            runOrdinal: context.input.runOrdinal,
            status: settledStatus,
            failure: null,
            threadDisposition,
          },
    );
    const subagentsRequiringCarryover = [...context.subagents.values()].filter(
      acpSubagentHasPendingBackgroundWork,
    );
    if (subagentsRequiringCarryover.length > 0 && !directStopQuarantine) {
      const sessionId = yield* Ref.get(activeSessionId);
      if (sessionId !== null) {
        yield* Ref.set(carryoverSubagents, {
          sessionId,
          projectsLateTerminals: settledStatus === "completed" || childTurnsContinue,
          subagents: subagentsRequiringCarryover,
        });
      }
    }
    yield* Ref.set(activeTurn, null);
    if (settledStatus === "completed" && !directStopQuarantine) {
      yield* detachBackgroundCommands(context);
    }
    steerInjections.clear();
    if (
      postSettleContinuationEnabledCell.value &&
      settledStatus === "completed" &&
      !directStopQuarantine &&
      (yield* Ref.get(runningBackgroundTaskIds)).size === 0 &&
      (yield* Ref.get(wakeBuffer)).some((notification) =>
        acpPostSettleContinuationOfferEvidence(notification, flavor),
      )
    ) {
      const sessionId = yield* Ref.get(activeSessionId);
      if (sessionId !== null) {
        yield* offerContinuationRun(sessionId);
      }
    }
    if (settledStatus !== "completed") {
      yield* Ref.set(midTurnUnreportedCompletedTaskIds, new Set());
    }
    yield* Deferred.succeed(context.completed, undefined).pipe(Effect.ignore);
  });

  const schedulePostSettleHoldExpiry = Effect.fn("AcpAdapter.schedulePostSettleHoldExpiry")(
    function* (context: ActiveAcpTurn) {
      const hold = flavor.postSettleCommandHold;
      if (hold === undefined) return;
      if (!context.promptSettled || context.finalized) return;
      const timeoutMillis = Duration.toMillis(hold.timeout);
      const isRunningCommand = (tool: AcpToolCallState) =>
        toolStatus(tool.status) === "running" && hold.isCommand(tool);
      let quietSince = yield* Clock.currentTimeMillis;
      // Armed even without a command yet: a pending reply can still start one.
      yield* Effect.gen(function* () {
        while (!context.finalized) {
          quietSince = Math.max(quietSince, context.lastProgressAt);
          const now = yield* Clock.currentTimeMillis;
          const remaining = quietSince + timeoutMillis - now;
          if (remaining > 0) {
            yield* Effect.sleep(Duration.millis(remaining));
            continue;
          }
          if (
            context.tools.values().some(isRunningCommand) &&
            !hasDeferredBackgroundWork(context, isRunningCommand)
          ) {
            yield* finalizeTurn(context, context.promptSettledStatus ?? "completed");
            return;
          }
          // Something else still holds the turn; count silence again once it clears.
          quietSince = now;
        }
      }).pipe(Effect.forkIn(sessionScope), Effect.asVoid);
    },
  );
  return {
    providerTurnPayload,
    terminalizeOpenRunOwnedItems,
    terminalizeOpenForegroundTools,
    promptStillRunsAfterHold,
    quarantineStoppedRun,
    reportAgentModeChanges,
    finalizeTurn,
    schedulePostSettleHoldExpiry,
  };
};

export type AcpSessionTurns = ReturnType<typeof makeAcpSessionTurns>;
