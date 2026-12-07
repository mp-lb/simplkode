import * as Cause from "effect/Cause";
import * as Clock from "effect/Clock";
import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Result from "effect/Result";
import * as Stream from "effect/Stream";
import * as SubscriptionRef from "effect/SubscriptionRef";
import type * as EffectAcpErrors from "@mp-lb/simplkode-effect-acp/errors";
import type * as EffectAcpSchema from "@mp-lb/simplkode-effect-acp/compat";
import * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import type { ProviderThread } from "@mp-lb/simplkode-contracts";
import { modelSelectionsEqual } from "@mp-lb/simplkode-shared/model";
import { makeProviderFailure } from "@mp-lb/simplkode-provider-core/server/failure";
import {
  providerMessageTextWithAttachmentPaths,
} from "@mp-lb/simplkode-provider-core/server/attachmentPrompt";
import { nativeThreadId } from "../threads.ts";
import type { ActiveAcpTurn } from "../sessionState.ts";
import type { ActiveAcpSubagent } from "../subagents.ts";
import { ACP_LOADED_COMMANDS_WAIT } from "../constants.ts";
import type { AcpAdapterFlavor } from "../flavor.ts";
import { isCompactionMessage, sendPromptWhenIdle } from "../prompts.ts";
import {
  acpIsAppOwnedWakeTurn,
  acpIsProviderContinuationMessage,
  acpTurnStartShouldPreserveContinuation,
} from "../wakes.ts";
import { refusedWithSessionIntact } from "../errors.ts";
import { addAcpUsage } from "../tokenUsage.ts";
import type { AcpSessionInput } from "../adapterContext.ts";
import type { AcpSessionIds } from "./ids.ts";
import type { AcpSessionState } from "./state.ts";
import type { AcpSessionConfiguration } from "./configuration.ts";
import type { AcpSessionTransport } from "./transport.ts";
import type { AcpSessionEvents } from "./events.ts";
import type { AcpSessionBackgroundWork } from "./backgroundWork.ts";
import type { AcpSessionWakes } from "./wakes.ts";
import type { AcpSessionAssistantText } from "./assistantText.ts";
import type { AcpSessionNativeChildren } from "./nativeChildren.ts";
import type { AcpSessionTurns } from "./turns.ts";
import type { AcpSessionIdle } from "./idle.ts";
import type { AcpSessionCarryover } from "./carryover.ts";
import type { AcpSessionUpdates } from "./updates.ts";
import type { AcpSessionRuntimeProcess } from "./runtimeProcess.ts";
import type { AcpSessionOpen } from "./open.ts";
import type { AcpSessionPromptInactivity } from "./promptInactivity.ts";
import type { AcpSessionAttachments } from "./attachments.ts";

/** Starting a turn, following its prompt, and steering it with another prompt. */
export const makeAcpSessionStartTurn = (
  ctx: AcpSessionInput
    & AcpSessionIds
    & AcpSessionState
    & AcpSessionConfiguration
    & AcpSessionTransport
    & AcpSessionEvents
    & AcpSessionBackgroundWork
    & AcpSessionWakes
    & AcpSessionAssistantText
    & AcpSessionNativeChildren
    & AcpSessionTurns
    & AcpSessionIdle
    & AcpSessionCarryover
    & AcpSessionUpdates
    & AcpSessionRuntimeProcess
    & AcpSessionOpen
    & AcpSessionPromptInactivity
    & AcpSessionAttachments,
) => {
  const {
    activateSession,
    activeInteractionMode,
    activeSelection,
    activeSessionId,
    activeSessionSetup,
    activeTurn,
    advertisedCommandNames,
    agentWorkCell,
    awaitRuntimeTeardown,
    carryoverSubagents,
    closeTextStreams,
    compactionMarkers,
    configureSession,
    configuredRuntimeMode,
    contextUsageBySessionId,
    continuationGeneration,
    continuationPermit,
    continuationRequested,
    defersFinalizeForBackgroundWorkCell,
    deriveProviderTurnId,
    driver,
    emitProviderEvent,
    finalizeTurn,
    finishRegisteredBackgroundTool,
    flavor,
    followsAgentWorkStateCell,
    handleSessionUpdate,
    handledBackgroundTaskIdsInActiveTurn,
    hasDeferredBackgroundWork,
    hasSurvivingBackgroundWork,
    host,
    idleReportedSubagents,
    input,
    lastTurnRoute,
    latestRuntimePolicyCell,
    loadingSessionId,
    markSessionCompacted,
    midTurnUnreportedCompletedTaskIds,
    nativeMetadataBySessionId,
    noWakeReports,
    options,
    pendingStopCloseTurnCell,
    postSettleContinuationEnabledCell,
    projectDeferredCarryoverTerminals,
    promptAttachmentBlocks,
    promptInactivityTimeoutMillis,
    promptRuntimeInstructions,
    providerThreadByNativeSessionId,
    providerTurnPayload,
    rearmDeferredFinalize,
    rememberSnapshotMessage,
    reportProviderRetry,
    resolvePromptParts,
    restartRuntimeAfterTeardownIfRequired,
    rootForegroundWorkCell,
    runRuntimeCallbackAtGeneration,
    runtimeCallbackGeneration,
    runtimeCallbackPermit,
    runtimeCell,
    runtimeRestartRequired,
    runtimeTransitionPermit,
    scheduleDeferredFinalizeCell,
    schedulePostSettleHoldExpiry,
    sessionScope,
    setActiveSessionSetup,
    settleIdleWork,
    steersWithPrompt,
    stopReasonFailure,
    stoppedRunQuarantine,
    suppressPostSettleMonitorPrompt,
    syncNativeChildren,
    terminalizeOpenForegroundTools,
    turnAttachedCell,
    useProviderThreadIdentity,
    validateModelSelection,
    wakeBuffer,
    wakeReports,
    watchPromptInactivity,
  } = ctx;
  /** Follows a turn's `session/prompt`; a prompt-steer's prompt supersedes the one before. */
  const followPrompt = (
    context: ActiveAcpTurn,
    prompt: (
      superseded: () => boolean,
    ) => Effect.Effect<EffectAcpSchema.PromptResponse, EffectAcpErrors.AcpError>,
    settle: {
      readonly generation: number;
      readonly checkPromptOutcome:
        | Effect.Success<ReturnType<NonNullable<AcpAdapterFlavor["watchPromptOutcome"]>>>
        | undefined;
      readonly promptParts: Effect.Success<ReturnType<typeof resolvePromptParts>> | null;
      readonly compactSession: AcpAdapterFlavor["compactSession"];
    },
  ): Effect.Effect<void> => {
    const sequence = ++context.promptSequence;
    const superseded = () => context.promptSequence !== sequence;
    return prompt(superseded).pipe(
      // Settle the wire before the completion callback's permit so a settled-soft
      // Stop sees the native return. Capture usage only before finalize: a late
      // response must not flip a settled turn.
      Effect.tap((result) =>
        Effect.suspend(() => {
          if (flavor.reportsPerTurnPromptUsage === true && !context.finalized) {
            context.promptUsage = addAcpUsage(context.promptUsage, result.usage);
          }
          return superseded()
            ? Effect.void
            : Deferred.succeed(context.promptWireSettled, undefined).pipe(Effect.asVoid);
        }),
      ),
      Effect.tap(() => options.testHooks?.afterPromptWireSettled?.() ?? Effect.void),
      Effect.flatMap((result) =>
        runRuntimeCallbackAtGeneration(
          settle.generation,
          Effect.gen(function* () {
            // Record delivery only for this runtime: a replacement can reuse the session id.
            // Grok cancels locally, refusals discard the prompt, and errors need a retry.
            // Native compaction sends no prompt, and the compacted session needs the notes.
            if (settle.compactSession !== undefined) {
              yield* markSessionCompacted(context.nativeThreadId);
            } else if (
              result.stopReason !== "cancelled" &&
              result.stopReason !== "refusal" &&
              result.stopReason !== "error"
            ) {
              const promptParts = settle.promptParts;
              yield* Ref.update(promptRuntimeInstructions, (current) => {
                if (promptParts?.runtimeInstructions === undefined) return current;
                const updated = new Map(current);
                updated.set(context.nativeThreadId, promptParts.runtimeInstructions);
                return updated;
              });
              yield* Ref.update(compactionMarkers, (current) => {
                if (promptParts?.runtimeInstructions === undefined) return current;
                const observedMarker = promptParts.compactionMarker;
                if (
                  observedMarker === undefined ||
                  current.get(context.nativeThreadId) !== observedMarker
                )
                  return current;
                const updated = new Map(current);
                updated.delete(context.nativeThreadId);
                return updated;
              });
            }
            if (context.finalized || followsAgentWorkStateCell.value || superseded()) return;
            // ACP v2 reports a failed prompt through its idle stop reason, not an RPC error.
            const hiddenFailure =
              settle.checkPromptOutcome === undefined ||
              context.interrupted ||
              result.stopReason === "error" ||
              result.stopReason === "cancelled"
                ? undefined
                : yield* settle.checkPromptOutcome(result);
            const resumeWith = hiddenFailure?.resumeWith;
            if (
              hiddenFailure !== undefined &&
              resumeWith !== undefined &&
              steersWithPrompt &&
              !context.outcomeResumed
            ) {
              context.outcomeResumed = true;
              yield* reportProviderRetry({
                sessionId: context.nativeThreadId,
                failure: hiddenFailure.failure,
              });
              yield* steerWithPrompt({
                threadId: context.input.threadId,
                runId: context.input.runId,
                providerThread: context.input.providerThread,
                providerTurnId: context.providerTurnId,
                message: { ...context.input.message, text: resumeWith, attachments: [] },
              }).pipe(
                Effect.catchCause(() =>
                  runRuntimeCallbackAtGeneration(
                    settle.generation,
                    Effect.gen(function* () {
                      if (context.finalized || context.interrupted) return;
                      yield* Ref.set(runtimeRestartRequired, true);
                      yield* terminalizeOpenForegroundTools(context, "failed");
                      yield* finalizeTurn(context, "failed", hiddenFailure.failure, {
                        childTurnsContinue: hasSurvivingBackgroundWork(context),
                        threadDisposition: hiddenFailure.threadDisposition,
                      });
                    }),
                  ),
                ),
                Effect.forkIn(sessionScope),
              );
              return;
            }
            if (hiddenFailure !== undefined) {
              yield* Ref.set(runtimeRestartRequired, true);
            }
            const failure =
              hiddenFailure?.failure ??
              (context.interrupted
                ? undefined
                : stopReasonFailure(result.stopReason, result.error));
            const status =
              failure !== undefined
                ? "failed"
                : result.stopReason === "cancelled"
                  ? context.interrupted
                    ? "interrupted"
                    : "cancelled"
                  : "completed";
            if (defersFinalizeForBackgroundWorkCell.value && !context.interrupted) {
              context.promptSettled = true;
              context.promptSettledStatus = status;
              for (const [taskId, completion] of context.backgroundCommands) {
                if (completion === null) continue;
                yield* finishRegisteredBackgroundTool({ taskId, ...completion });
              }
            }
            if (failure !== undefined) {
              yield* terminalizeOpenForegroundTools(context, "failed");
              // Unlike an RPC failure, the agent survives an idle error, so its
              // background tools and subagents keep reporting to this run.
              yield* finalizeTurn(context, "failed", failure, {
                childTurnsContinue: hasSurvivingBackgroundWork(context),
                ...(hiddenFailure === undefined
                  ? {}
                  : { threadDisposition: hiddenFailure.threadDisposition }),
              });
              return;
            }
            yield* idleReportedSubagents(context);
            if (context.finalized) return;
            const deferredBackgroundWork =
              defersFinalizeForBackgroundWorkCell.value &&
              !context.interrupted &&
              hasDeferredBackgroundWork(context);
            const pendingReply =
              !deferredBackgroundWork &&
              defersFinalizeForBackgroundWorkCell.value &&
              status === "completed" &&
              !context.interrupted &&
              flavor.hasPendingReply !== undefined
                ? yield* flavor.hasPendingReply(context.nativeThreadId)
                : false;
            if (context.finalized) return;
            if (deferredBackgroundWork || pendingReply) {
              yield* closeTextStreams(context);
              yield* schedulePostSettleHoldExpiry(context);
              if (pendingReply) {
                context.replyOpen = true;
                yield* scheduleDeferredFinalizeCell.value(context);
              }
              yield* (
                options.testHooks?.afterPromptSettledWithBackgroundWork?.() ?? Effect.void
              );
              return;
            }
            yield* finalizeTurn(context, status);
          }),
        ).pipe(
          Effect.andThen(() => options.testHooks?.afterPromptCallback?.() ?? Effect.void),
          Effect.asVoid,
        ),
      ),
      Effect.catchCause((cause) =>
        runRuntimeCallbackAtGeneration(
          settle.generation,
          Effect.gen(function* () {
            if (context.finalized || superseded()) return;
            const error = Cause.findError(cause);
            // Native close rejects prompts cancelled before insertion with -32800.
            const interrupted =
              context.interrupted ||
              (pendingStopCloseTurnCell.value === context &&
                Result.isSuccess(error) &&
                error.success._tag === "AcpRequestError" &&
                error.success.code === -32800);
            const failure = Cause.squash(cause);
            // A resumed prompt stands in for an outcome failure, which always restarts.
            if (
              !interrupted &&
              (context.outcomeResumed ||
                flavor.restartRuntimeAfterPromptError?.(failure) === true)
            ) {
              yield* Ref.set(runtimeRestartRequired, true);
            }
            // An agent that answered with an error may still finish tools it started,
            // never pending ones; any other failure means its process or pipe is gone.
            const agentAnswered =
              Result.isSuccess(error) && error.success._tag === "AcpRequestError";
            if (!interrupted) {
              yield* terminalizeOpenForegroundTools(context, "failed", {
                unstartedOnly: agentAnswered,
              });
            }
            yield* finalizeTurn(
              context,
              interrupted ? "interrupted" : "failed",
              flavor.promptFailure?.(failure) ??
                makeProviderFailure({
                  cause: failure,
                  class: "provider_error",
                }),
            ).pipe(
              Effect.andThen(
                Effect.logWarning("provider.acp-prompt-failed", {
                  driver,
                  providerSessionId: input.providerSessionId,
                  providerThreadId: context.input.providerThread.id,
                  providerTurnId: context.providerTurnId,
                  cause,
                }),
              ),
            );
          }),
        ).pipe(Effect.asVoid),
      ),
    );
  };

  const startTurnUnlocked = Effect.fn("AcpAdapter.startTurn")(
    function* (turnInput: ProviderAdapter.ProviderAdapterTurnInput) {
      yield* awaitRuntimeTeardown();
      const existing = yield* Ref.get(activeTurn);
      if (existing !== null) {
        return yield* new ProviderAdapter.ProviderAdapterProtocolError({
          driver,
          detail: `ACP provider turn ${existing.providerTurnId} is still active`,
          reason: "previous_turn_active",
        });
      }
      useProviderThreadIdentity(turnInput.providerThread);
      // load/resume can invoke client methods; install the incoming policy before activation.
      latestRuntimePolicyCell.value = turnInput.runtimePolicy;
      const requestedSessionId = yield* nativeThreadId(driver, turnInput.providerThread);
      const restartAfterInterrupt = yield* restartRuntimeAfterTeardownIfRequired(
        turnInput.threadId,
      );
      const needsSessionActivation =
        (yield* Ref.get(activeSessionId)) !== requestedSessionId || restartAfterInterrupt;
      if (needsSessionActivation) {
        const activated = yield* activateSession(requestedSessionId, turnInput.threadId);
        yield* Ref.set(activeSessionId, activated.sessionId);
        yield* Ref.set(loadingSessionId, null);
        yield* setActiveSessionSetup(activated);
        yield* configureSession(activated, turnInput.modelSelection, turnInput.runtimePolicy);
        yield* Ref.set(activeSelection, turnInput.modelSelection);
        yield* Ref.set(activeInteractionMode, turnInput.runtimePolicy.interactionMode);
      } else {
        const configuredSelection = yield* Ref.get(activeSelection);
        const configuredInteractionMode = yield* Ref.get(activeInteractionMode);
        if (
          configuredSelection === null ||
          !modelSelectionsEqual(configuredSelection, turnInput.modelSelection) ||
          configuredInteractionMode !== turnInput.runtimePolicy.interactionMode ||
          (yield* Ref.get(configuredRuntimeMode)) !== turnInput.runtimePolicy.runtimeMode
        ) {
          const currentSessionSetup = yield* Ref.get(activeSessionSetup);
          if (currentSessionSetup === null) {
            return yield* new ProviderAdapter.ProviderAdapterProtocolError({
              driver,
              detail: `ACP session ${requestedSessionId} has no active setup metadata`,
            });
          }
          yield* configureSession(
            currentSessionSetup,
            turnInput.modelSelection,
            turnInput.runtimePolicy,
          );
          yield* Ref.set(activeSelection, turnInput.modelSelection);
          yield* Ref.set(activeInteractionMode, turnInput.runtimePolicy.interactionMode);
        }
      }
      // Checked after activation: a loaded session advertises its own commands.
      const compactionSetup = yield* Ref.get(activeSessionSetup);
      const sessionCommandNames =
        flavor.compactViaAdvertisedCommand === true && isCompactionMessage(turnInput.message)
          ? yield* SubscriptionRef.changes(advertisedCommandNames).pipe(
              Stream.map((names) => names.get(requestedSessionId)),
              Stream.filter((names) => names !== undefined),
              Stream.runHead,
              Effect.timeoutOption(ACP_LOADED_COMMANDS_WAIT),
              Effect.map(Option.flatten),
            )
          : Option.none<ReadonlySet<string>>();
      if (
        isCompactionMessage(turnInput.message) &&
        ((flavor.compactViaAdvertisedCommand === true &&
          !Option.exists(sessionCommandNames, (names) => names.has("compact"))) ||
          (flavor.compactSession !== undefined &&
            (compactionSetup === null ||
              !flavor.compactSession.supported(compactionSetup.initializeResult))))
      ) {
        return yield* new ProviderAdapter.ProviderCompactionUnsupportedError({
          driver,
          providerThreadId: turnInput.providerThread.id,
        });
      }
      yield* validateModelSelection(turnInput.modelSelection);
      yield* Ref.set(lastTurnRoute, {
        threadId: turnInput.threadId,
        providerThreadId: turnInput.providerThread.id,
      });
      yield* Ref.set(suppressPostSettleMonitorPrompt, false);
      yield* Ref.set(handledBackgroundTaskIdsInActiveTurn, new Set());
      // Continuations consume existing wake traffic without re-prompting ACP.
      const isContinuationTurn =
        (postSettleContinuationEnabledCell.value || followsAgentWorkStateCell.value) &&
        acpIsProviderContinuationMessage(turnInput.message);
      const isAppOwnedWakeTurn = acpIsAppOwnedWakeTurn(turnInput.message);
      if (!isAppOwnedWakeTurn) {
        yield* Ref.set(midTurnUnreportedCompletedTaskIds, new Set());
      }
      const continuationWasRequested = yield* continuationPermit.withPermit(
        Effect.gen(function* () {
          const wasRequested = yield* Ref.get(continuationRequested);
          const preserveBufferedContinuation = acpTurnStartShouldPreserveContinuation({
            continuationRequested: wasRequested,
            isContinuationTurn,
            wakeBufferLength: (yield* Ref.get(wakeBuffer)).length,
          });
          if (!isContinuationTurn && !isAppOwnedWakeTurn && !preserveBufferedContinuation) {
            yield* Ref.set(wakeBuffer, []);
            yield* Ref.set(wakeReports, noWakeReports);
          }
          if (preserveBufferedContinuation) return wasRequested;
          yield* Ref.update(continuationGeneration, (value) => value + 1);
          yield* Ref.set(continuationRequested, false);
          return wasRequested;
        }),
      );
      const promptParts = isContinuationTurn
        ? null
        : yield* resolvePromptParts(turnInput, requestedSessionId);
      const startedAt = yield* DateTime.now;
      const nativeTurnId = `${requestedSessionId}:turn:${turnInput.providerTurnOrdinal}`;
      const providerTurnId = deriveProviderTurnId(nativeTurnId);
      const completed = yield* Deferred.make<void, never>();
      const promptWireSettled = yield* Deferred.make<void, never>();
      const promptDispatched = yield* Deferred.make<void, never>();
      const promptStarted = yield* Deferred.make<void, never>();
      const rememberedContextUsage = (yield* Ref.get(contextUsageBySessionId)).get(
        requestedSessionId,
      );
      const rememberedNativeMetadata = (yield* Ref.get(nativeMetadataBySessionId)).get(
        requestedSessionId,
      );
      const initialNativeMetadata =
        rememberedNativeMetadata === undefined
          ? (turnInput.providerThread.nativeMetadata ?? null)
          : {
              ...turnInput.providerThread.nativeMetadata,
              ...rememberedNativeMetadata,
            };
      if (initialNativeMetadata !== null) {
        yield* Ref.update(nativeMetadataBySessionId, (current) =>
          new Map(current).set(requestedSessionId, initialNativeMetadata),
        );
      }
      const context: ActiveAcpTurn = {
        input: turnInput,
        providerTurnId,
        nativeThreadId: requestedSessionId,
        nativeTurnId,
        startedAt,
        completed,
        itemOrdinals: new Map(),
        outgoingPrompt:
          (yield* Ref.get(activeSessionSetup))?.initializeResult.protocolVersion === 2
            ? promptParts?.prompt
            : undefined,
        user: { current: null, nextSegment: 0, closedNamedSegments: new Map() },
        assistant: { current: null, nextSegment: 0, closedNamedSegments: new Map() },
        reasoning: { current: null, nextSegment: 0, closedNamedSegments: new Map() },
        contextUsage: rememberedContextUsage ?? turnInput.providerThread.contextUsage ?? null,
        nativeMetadata: initialNativeMetadata,
        tools: new Map(),
        stoppedToolCallIds: new Set(),
        toolUpdatesSkipped: new Map(),
        toolStartedAt: new Map(),
        subagents: new Map(),
        subagentsBySessionId: new Map(),
        pendingSubagentNotifications: new Map(),
        toolCallIdsByBackgroundTaskId: new Map(),
        backgroundCommands: new Map(),
        persistentBackgroundTaskIds: new Set(),
        awaitingBackgroundHydration: new Set(),
        pendingInjectedReport: new Set(),
        earlyInjectedReportObserved: false,
        plans: new Map(),
        interrupted: false,
        finalized: false,
        finalizedStatus: null,
        promptSettled: false,
        promptSettledStatus: null,
        workAccepted: false,
        promptWireSettled,
        promptDispatched,
        foregroundIdle: yield* Deferred.make<void>(),
        promptSequence: 0,
        outcomeResumed: false,
        promptSentAt: null,
        promptStarted,
        promptUsage: undefined,
        backgroundFinalizeGeneration: 0,
        replyOpen: false,
        lastProgressAt: 0,
        inactivityWatchdog: undefined,
      };
      const carryover = yield* Ref.getAndSet(carryoverSubagents, null);
      let rehydratedCarryoverSubagents: ReadonlyArray<ActiveAcpSubagent> = [];
      if (carryover !== null && carryover.sessionId === requestedSessionId) {
        rehydratedCarryoverSubagents = carryover.subagents;
        for (const subagent of carryover.subagents) {
          const nativeId = subagent.task.nativeTaskRef?.nativeId ?? null;
          if (nativeId !== null) {
            context.subagents.set(nativeId, subagent);
          }
          if (subagent.childSessionId !== null) {
            context.subagentsBySessionId.set(subagent.childSessionId, subagent);
          }
        }
      }
      yield* Ref.set(activeTurn, context);
      yield* Ref.set(stoppedRunQuarantine, false);
      const runningTurn = providerTurnPayload(context, "running", null);
      yield* emitProviderEvent({
        type: "provider_turn.updated",
        driver,
        threadId: turnInput.threadId,
        providerTurn: runningTurn,
      });
      const activeProviderThread: ProviderThread = {
        ...turnInput.providerThread,
        providerSessionId: input.providerSessionId,
        status: "active",
        contextUsage: context.contextUsage,
        nativeMetadata: context.nativeMetadata,
        updatedAt: startedAt,
      };
      yield* Ref.update(providerThreadByNativeSessionId, (current) =>
        new Map(current).set(requestedSessionId, activeProviderThread),
      );
      yield* emitProviderEvent({
        type: "provider_thread.updated",
        driver,
        providerThread: activeProviderThread,
      });
      yield* rememberSnapshotMessage({
        createdBy: turnInput.message.createdBy,
        creationSource: turnInput.message.creationSource,
        ...(turnInput.message.scheduledTaskId === undefined
          ? {}
          : { scheduledTaskId: turnInput.message.scheduledTaskId }),
        ...(turnInput.message.senderThreadId === undefined
          ? {}
          : { senderThreadId: turnInput.message.senderThreadId }),
        id: turnInput.message.messageId,
        threadId: turnInput.threadId,
        runId: turnInput.runId,
        nodeId: turnInput.rootNodeId,
        role: "user",
        text: turnInput.message.text,
        attachments: [...turnInput.message.attachments],
        streaming: false,
        createdAt: startedAt,
        updatedAt: startedAt,
      });
      if (followsAgentWorkStateCell.value)
        yield* runtimeCallbackPermit.withPermit(syncNativeChildren(context));
      const attached = turnAttachedCell.value;
      turnAttachedCell.value = yield* Deferred.make<boolean>();
      yield* Deferred.succeed(attached, true);
      // Every attach ends the deferred-terminal contract, but only the
      // queued provider continuation owns wake traffic. A user turn may
      // start before that continuation and must leave its buffer intact.
      yield* projectDeferredCarryoverTerminals(rehydratedCarryoverSubagents);
      // Retain projected terminals during wake drain so monotonic guards reject replayed spawns.
      if (isContinuationTurn) {
        yield* Ref.set(continuationRequested, false);
        yield* Ref.update(wakeReports, ({ reports, offered }) => ({
          reports: new Map([...reports].filter(([key]) => !offered.has(key))),
          offered: noWakeReports.offered,
        }));
        const takeWakeBuffer = Ref.modify(wakeBuffer, (current) => {
          const next: Array<EffectAcpSchema.SessionNotification> = [];
          return [
            current.filter((notification) => notification.sessionId === requestedSessionId),
            next,
          ] as const;
        });
        if (followsAgentWorkStateCell.value) {
          yield* runtimeCallbackPermit.withPermit(
            Effect.gen(function* () {
              const liveWork = agentWorkCell.value;
              yield* Effect.forEach(yield* takeWakeBuffer, handleSessionUpdate, {
                discard: true,
              });
              agentWorkCell.value = liveWork;
              context.workAccepted = true;
              yield* settleIdleWork(context);
            }),
          );
          return;
        }
        const drainedWakeCount = yield* takeWakeBuffer.pipe(
          Effect.tap((drained) =>
            Effect.forEach(drained, handleSessionUpdate, {
              concurrency: 1,
              discard: true,
            }),
          ),
          Effect.map((drained) => drained.length),
        );
        // A root woken after foreground idle ends on its next idle report.
        if (drainedWakeCount > 0 && rootForegroundWorkCell.value !== undefined) {
          yield* runtimeCallbackPermit.withPermit(
            Effect.suspend(() => {
              if (rootForegroundWorkCell.value === "idle") return finalizeTurn(context, "completed");
              context.workAccepted = true;
              return Effect.void;
            }),
          );
          return;
        }
        context.promptSettled = true;
        context.promptSettledStatus = "completed";
        // The replayed reply ended before the prompt counted as settled.
        yield* idleReportedSubagents(context);
        if (drainedWakeCount === 0) {
          if (continuationWasRequested && defersFinalizeForBackgroundWorkCell.value) {
            if (hasDeferredBackgroundWork(context)) {
              yield* rearmDeferredFinalize(context);
            } else {
              yield* scheduleDeferredFinalizeCell.value(context);
            }
          } else {
            yield* finalizeTurn(context, "completed");
          }
          return;
        }
        if (!context.finalized) {
          yield* schedulePostSettleHoldExpiry(context);
          if (hasDeferredBackgroundWork(context)) {
            yield* rearmDeferredFinalize(context);
          } else {
            yield* scheduleDeferredFinalizeCell.value(context);
          }
        }
        return;
      }
      const checkPromptOutcome =
        flavor.watchPromptOutcome === undefined
          ? undefined
          : yield* flavor.watchPromptOutcome(requestedSessionId);
      const promptGeneration = yield* Ref.get(runtimeCallbackGeneration);
      const promptOptions = {
        dispatched: context.promptDispatched,
        released: context.foregroundIdle,
      };
      context.promptSentAt = yield* Clock.currentTimeMillis;
      if (promptInactivityTimeoutMillis !== undefined) {
        context.inactivityWatchdog = yield* watchPromptInactivity(
          context,
          promptGeneration,
          promptInactivityTimeoutMillis,
          checkPromptOutcome,
        ).pipe(Effect.forkIn(sessionScope));
      }
      const compactSession = isCompactionMessage(turnInput.message)
        ? flavor.compactSession
        : undefined;
      yield* followPrompt(
        context,
        (superseded) =>
          compactSession === undefined
            ? sendPromptWhenIdle(
                context,
                () => runtimeCell.value.prompt({ prompt: promptParts!.prompt }, promptOptions),
                superseded,
              )
            : Deferred.succeed(context.promptDispatched, undefined).pipe(
                Effect.andThen(compactSession.compact(runtimeCell.value, requestedSessionId)),
                Effect.as({
                  stopReason: "end_turn",
                } satisfies EffectAcpSchema.PromptResponse),
              ),
        {
          generation: promptGeneration,
          checkPromptOutcome,
          promptParts,
          compactSession,
        },
      ).pipe(Effect.forkIn(sessionScope));
    },
    (effect, turnInput) =>
      effect.pipe(
        Effect.mapError(
          (cause) =>
            new ProviderAdapter.ProviderAdapterTurnStartError({
              driver,
              threadId: turnInput.threadId,
              providerThreadId: turnInput.providerThread.id,
              runId: turnInput.runId,
              cause,
              // The prompt is sent from a forked fiber, and its failures settle the turn
              // instead of reaching here, so no prompt was sent when this fails.
              ...(refusedWithSessionIntact(cause) ? { refusedBeforePrompt: true } : {}),
            }),
        ),
      ),
  );

  const startTurn = Effect.fn("AcpAdapter.startTurn.transition")(function* (
    turnInput: ProviderAdapter.ProviderAdapterTurnInput,
  ) {
    return yield* runtimeTransitionPermit.withPermit(startTurnUnlocked(turnInput));
  });

  const steerWithPrompt = Effect.fn("AcpAdapter.steerWithPrompt")(function* (
    turnInput: ProviderAdapter.ProviderAdapterSteerInput,
  ) {
    const text = yield* providerMessageTextWithAttachmentPaths({
      text: turnInput.message.text,
      attachments: turnInput.message.attachments,
      resolveAttachmentPath: host.resolveAttachmentPath,
      resolveExtractedTextPath: host.resolveExtractedTextPath,
    });
    const attachmentBlocks = yield* promptAttachmentBlocks(
      text,
      turnInput.message.attachments,
    );
    const [dispatched, context] = yield* runtimeTransitionPermit.withPermit(
      Effect.gen(function* () {
        const context = yield* Ref.get(activeTurn);
        if (
          context === null ||
          context.finalized ||
          context.interrupted ||
          context.providerTurnId !== turnInput.providerTurnId
        ) {
          return yield* new ProviderAdapter.ProviderAdapterProtocolError({
            driver,
            detail: `Provider turn ${turnInput.providerTurnId} is not active and cannot be steered.`,
          });
        }
        const generation = yield* Ref.get(runtimeCallbackGeneration);
        const checkPromptOutcome =
          flavor.watchPromptOutcome === undefined
            ? undefined
            : yield* flavor.watchPromptOutcome(context.nativeThreadId);
        const dispatched = yield* Deferred.make<void, never>();
        const steered = yield* runRuntimeCallbackAtGeneration(
          generation,
          Effect.gen(function* () {
            if (context.finalized || context.interrupted) return false;
            const steerPrompt: Array<EffectAcpSchema.ContentBlock> = [
              { type: "text", text },
              ...attachmentBlocks,
            ];
            // The steer prompt carries the turn on, also past a prompt that already settled.
            const released = context.foregroundIdle;
            context.foregroundIdle = yield* Deferred.make<void>();
            if (yield* Deferred.isDone(context.promptWireSettled)) {
              context.promptWireSettled = yield* Deferred.make<void, never>();
            }
            context.promptSettled = false;
            context.promptSettledStatus = null;
            context.backgroundFinalizeGeneration += 1;
            context.promptSentAt = yield* Clock.currentTimeMillis;
            context.lastProgressAt = context.promptSentAt;
            const watchdog = context.inactivityWatchdog;
            context.inactivityWatchdog = undefined;
            if (watchdog !== undefined) {
              yield* Fiber.interrupt(watchdog).pipe(Effect.forkDetach, Effect.asVoid);
            }
            if (promptInactivityTimeoutMillis !== undefined) {
              context.inactivityWatchdog = yield* watchPromptInactivity(
                context,
                generation,
                promptInactivityTimeoutMillis,
                checkPromptOutcome,
              ).pipe(Effect.forkIn(sessionScope));
            }
            const releasedForSteer = context.foregroundIdle;
            yield* followPrompt(
              context,
              (superseded) =>
                sendPromptWhenIdle(
                  context,
                  () =>
                    runtimeCell.value.prompt(
                      { prompt: steerPrompt },
                      { dispatched, released: releasedForSteer },
                    ),
                  superseded,
                ),
              {
                generation,
                checkPromptOutcome,
                promptParts: null,
                compactSession: undefined,
              },
            ).pipe(Effect.forkIn(sessionScope));
            yield* Deferred.succeed(released, undefined);
            return true;
          }),
        );
        if (!Option.contains(steered, true)) {
          return yield* new ProviderAdapter.ProviderAdapterProtocolError({
            driver,
            detail: `Provider turn ${turnInput.providerTurnId} ended before it could be steered.`,
          });
        }
        return [dispatched, context] as const;
      }),
    );
    yield* Deferred.await(dispatched);
    // A wake run sent no prompt, so its inactivity watchdog waits for this one.
    yield* Deferred.succeed(context.promptDispatched, undefined);
  });
  return { followPrompt, startTurnUnlocked, startTurn, steerWithPrompt };
};

export type AcpSessionStartTurn = ReturnType<typeof makeAcpSessionStartTurn>;
