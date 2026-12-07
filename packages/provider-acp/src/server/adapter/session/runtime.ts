import * as Cause from "effect/Cause";
import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as Option from "effect/Option";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";
import * as EffectAcpErrors from "@mp-lb/simplkode-effect-acp/errors";
import * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import type { ModelSelection, ProviderThread } from "@mp-lb/simplkode-contracts";
import {
  providerMessageTextWithAttachmentPaths,
} from "@mp-lb/simplkode-provider-core/server/attachmentPrompt";
import { acpThreadEnvironment, makeProviderThread, nativeThreadId } from "../threads.ts";
import { emptySnapshotState } from "../sessionState.ts";
import { acpSubagentHasPendingBackgroundWork } from "../subagents.ts";
import { ACP_STOP_CONFIRM_TIMEOUT_MS, STEER_DELIVERY_BOUND } from "../constants.ts";
import type { AcpSessionInput } from "../adapterContext.ts";
import type { AcpSessionIds } from "./ids.ts";
import type { AcpSessionTerminals } from "./terminals.ts";
import type { AcpSessionState } from "./state.ts";
import type { AcpSessionConfiguration } from "./configuration.ts";
import type { AcpSessionTransport } from "./transport.ts";
import type { AcpSessionEvents } from "./events.ts";
import type { AcpSessionNativeChildren } from "./nativeChildren.ts";
import type { AcpSessionTurns } from "./turns.ts";
import type { AcpSessionCarryover } from "./carryover.ts";
import type { AcpSessionApprovals } from "./approvals.ts";
import type { AcpSessionRuntimeProcess } from "./runtimeProcess.ts";
import type { AcpSessionOpen } from "./open.ts";
import type { AcpSessionAttachments } from "./attachments.ts";
import type { AcpSessionStartTurn } from "./startTurn.ts";

/** The session runtime the engine drives. */
export const makeAcpSessionRuntime = Effect.fnUntraced(function* (
  ctx: AcpSessionInput
    & AcpSessionIds
    & AcpSessionTerminals
    & AcpSessionState
    & AcpSessionConfiguration
    & AcpSessionTransport
    & AcpSessionEvents
    & AcpSessionNativeChildren
    & AcpSessionTurns
    & AcpSessionCarryover
    & AcpSessionApprovals
    & AcpSessionRuntimeProcess
    & AcpSessionOpen
    & AcpSessionAttachments
    & AcpSessionStartTurn,
) {
  const {
    activateSession,
    activeInteractionMode,
    activeSelection,
    activeSessionId,
    activeSessionSetup,
    activeTurn,
    advanceRuntimeCallbackGeneration,
    agentRequests,
    agentWorkCell,
    awaitAdmittedNativeResponses,
    awaitNativeResponseAcknowledgements,
    awaitRuntimeTeardown,
    cancelPendingRuntimeRequests,
    carryoverSubagents,
    closeNativeTransport,
    commitReplacementSession,
    compactsContext,
    configureSession,
    contextUsageBySessionId,
    continuationClosed,
    continuationGeneration,
    continuationPermit,
    continuationRequested,
    continuationRequests,
    driver,
    events,
    finalizeTurn,
    flavor,
    followsAgentWorkStateCell,
    hasWorkingDescendant,
    host,
    idAllocator,
    imageAttachmentBlocks,
    input,
    itemIdentityVersionCell,
    loadingSessionId,
    midTurnUnreportedCompletedTaskIds,
    nativeChildren,
    options,
    pendingRuntimeRequests,
    pendingStopCloseTurnCell,
    postSettleContinuationEnabledCell,
    prepareTerminalEnvironment,
    promptStillRunsAfterHold,
    providerSessionCell,
    providerThreadByNativeSessionId,
    quarantineNativeTransportAtGeneration,
    quarantineStoppedRun,
    restartRuntimeAfterTeardownIfRequired,
    runningBackgroundTaskIds,
    runtimeCallbackGeneration,
    runtimeCallbackPermit,
    runtimeCell,
    runtimeRestartRequired,
    runtimeScopeCell,
    runtimeTeardownState,
    runtimeTransitionPermit,
    sessionScope,
    setActiveSessionSetup,
    snapshot,
    startReplacementAcpRuntime,
    startTurn,
    started,
    steerInjection,
    steerInjections,
    steerWithPrompt,
    steersWithPrompt,
    stoppedRunQuarantine,
    terminalizeCarryoverSubagents,
    trailingTranscriptDrains,
    useProviderThreadIdentity,
    wakeBuffer,
    withModelContextWindow,
  } = ctx;
  yield* Effect.addFinalizer(() =>
    Effect.gen(function* () {
      yield* continuationPermit.withPermit(
        Effect.gen(function* () {
          yield* Ref.set(continuationClosed, true);
          yield* Ref.update(continuationGeneration, (value) => value + 1);
        }),
      );
      // A session released mid-prompt (worktree handoff) never sees its prompt settle.
      const openTurn = yield* Ref.get(activeTurn);
      if (openTurn !== null && !openTurn.finalized) {
        openTurn.interrupted = true;
        yield* finalizeTurn(openTurn, "interrupted");
      }
      const requests = [...(yield* Ref.get(pendingRuntimeRequests)).values()];
      yield* Effect.forEach(
        requests,
        (request) =>
          request.type === "approval"
            ? Deferred.succeed(request.decision, "cancel").pipe(Effect.ignore)
            : Deferred.succeed(request.answers, null).pipe(Effect.ignore),
        { discard: true },
      );
      const closingError = new EffectAcpErrors.AcpTransportError({
        detail: "The ACP session closed before its admitted response reached the transport",
        cause: "ACP session transport closed",
      });
      yield* Effect.forEach(
        requests,
        (request) => Deferred.fail(request.nativeResponseAcknowledgement, closingError),
        { discard: true },
      );
      const transportHadOutstandingResponses = yield* closeNativeTransport;
      const sessionCapabilities =
        started.initializeResult.agentCapabilities?.sessionCapabilities;
      if (sessionCapabilities?.close != null) {
        yield* runtimeTransitionPermit.withPermitsIfAvailable(1)(
          Effect.gen(function* () {
            const teardownState = yield* Ref.get(runtimeTeardownState);
            const restartRequired = yield* Ref.get(runtimeRestartRequired);
            if (
              teardownState._tag === "Idle" &&
              !restartRequired &&
              !transportHadOutstandingResponses
            ) {
              // Finalizers can't be interrupted, so an agent that never
              // answers would keep its process and this scope open.
              yield* runtimeCell.value
                .closeSession()
                .pipe(Effect.timeoutOption("10 seconds"), Effect.ignore);
            }
          }),
        );
      }
      if (flavor.assertComplete !== undefined) {
        yield* flavor.assertComplete.pipe(Effect.orDie);
      }
      if (runtimeScopeCell.value !== undefined) {
        yield* Scope.close(runtimeScopeCell.value, Exit.void).pipe(Effect.ignore);
      }
    }),
  );

  // A replacement agent can negotiate capabilities the initial agent did not have.
  const canReportBackgroundWork =
    continuationRequests !== undefined &&
    (flavor.followAgentWorkState === true || Boolean(flavor.enablePostSettleContinuation));
  const sessionHasPendingBackgroundWork = Effect.gen(function* () {
    if (!postSettleContinuationEnabledCell.value && !followsAgentWorkStateCell.value) return false;
    const rootSessionId = yield* Ref.get(activeSessionId);
    if (
      followsAgentWorkStateCell.value &&
      rootSessionId !== null &&
      hasWorkingDescendant(rootSessionId)
    )
      return true;
    if (
      followsAgentWorkStateCell.value &&
      (agentWorkCell.value?.state === "running" ||
        agentWorkCell.value?.state === "requires_action" ||
        agentRequests.size > 0)
    )
      return true;
    if ((yield* Ref.get(wakeBuffer)).length > 0) return true;
    if ((yield* Ref.get(midTurnUnreportedCompletedTaskIds)).size > 0) return true;
    if (yield* Ref.get(continuationRequested)) return true;
    if ((yield* Ref.get(runningBackgroundTaskIds)).size > 0) return true;
    const active = yield* Ref.get(activeTurn);
    if (
      active !== null &&
      [...active.subagents.values()].some(acpSubagentHasPendingBackgroundWork)
    ) {
      return true;
    }
    const carryover = yield* Ref.get(carryoverSubagents);
    if (carryover !== null && carryover.subagents.some(acpSubagentHasPendingBackgroundWork)) {
      return true;
    }
    return false;
  });
  const sessionRuntime: ProviderAdapter.ProviderAdapterSessionRuntime = {
    instanceId: options.instanceId,
    driver,
    providerSessionId: input.providerSessionId,
    get providerSession() {
      return providerSessionCell.value;
    },
    events: Stream.fromEffectRepeat(Queue.take(events)),
    ...(flavor.getModelContextWindow === undefined
      ? {}
      : {
          getModelContextWindow: (selection) => {
            const session = Ref.getUnsafe(activeSessionSetup);
            return session === null
              ? undefined
              : flavor.getModelContextWindow?.(selection, session);
          },
        }),
    ...(canReportBackgroundWork
      ? { hasPendingBackgroundWork: sessionHasPendingBackgroundWork }
      : {}),
    // Root-subscription probe: only simplkode's own trailing transcript reads. Replacement checks
    // (includeSubagents) keep the session-wide answer they used before this probe existed.
    hasPendingBackgroundWorkForThread: (providerThread, options) =>
      options?.includeSubagents === true
        ? canReportBackgroundWork
          ? sessionHasPendingBackgroundWork
          : Effect.succeed(false)
        : Effect.sync(() =>
            [...trailingTranscriptDrains].some(
              (subagent) =>
                subagent.rootSessionId === providerThread.nativeThreadRef?.nativeId,
            ),
          ),
    ensureThread: Effect.fn("AcpAdapter.ensureThread")(
      function* (threadInput: ProviderAdapter.ProviderAdapterEnsureThreadInput) {
        return yield* runtimeTransitionPermit.withPermit(
          Effect.gen(function* () {
            if (threadInput.forceNewNativeThread) {
              const currentTurn = yield* Ref.get(activeTurn);
              const pendingWork = yield* (
                sessionRuntime.hasPendingBackgroundWork ?? Effect.succeed(false)
              );
              if (currentTurn !== null || pendingWork)
                return yield* new ProviderAdapter.ProviderAdapterProtocolError({
                  driver,
                  detail:
                    "Cannot replace ACP session while a turn or background work is active",
                });
              yield* awaitRuntimeTeardown();
              const previousItemIdentityVersion = itemIdentityVersionCell.value;
              itemIdentityVersionCell.value = 2;
              prepareTerminalEnvironment(acpThreadEnvironment(threadInput.threadId));
              yield* startReplacementAcpRuntime(threadInput.threadId, (candidate) =>
                commitReplacementSession(threadInput.threadId, candidate),
              ).pipe(
                Effect.tapError(() =>
                  Effect.sync(() => {
                    itemIdentityVersionCell.value = previousItemIdentityVersion;
                  }),
                ),
              );
            }
            const now = yield* DateTime.now;
            const sessionId = yield* Ref.get(activeSessionId);
            if (sessionId === null) {
              return yield* new ProviderAdapter.ProviderAdapterProtocolError({
                driver,
                detail: "ACP runtime did not produce a session id",
              });
            }
            const created = makeProviderThread({
              driver,
              providerInstanceId: options.instanceId,
              idAllocator,
              appThreadId: threadInput.threadId,
              providerSessionId: input.providerSessionId,
              nativeThreadId: sessionId,
              ...(itemIdentityVersionCell.value === undefined ? {} : { itemIdentityVersion: itemIdentityVersionCell.value }),
              now,
            });
            const replayedUsage = (yield* Ref.get(contextUsageBySessionId)).get(sessionId);
            const contextUsage =
              replayedUsage === undefined
                ? null
                : yield* withModelContextWindow(sessionId, replayedUsage);
            if (contextUsage !== null) {
              yield* Ref.update(contextUsageBySessionId, (current) =>
                new Map(current).set(sessionId, contextUsage),
              );
            }
            const providerThread =
              threadInput.forceNewNativeThread && threadInput.existingProviderThread
                ? { ...created, id: threadInput.existingProviderThread.id }
                : { ...created, contextUsage };
            yield* Ref.update(providerThreadByNativeSessionId, (current) =>
              new Map(current).set(sessionId, providerThread),
            );
            return providerThread;
          }),
        );
      },
      (effect, threadInput) =>
        effect.pipe(
          Effect.mapError(
            (cause) =>
              new ProviderAdapter.ProviderAdapterEnsureThreadError({
                driver,
                threadId: threadInput.threadId,
                cause,
              }),
          ),
        ),
    ),
    resumeThread: Effect.fn("AcpAdapter.resumeThread")(
      function* (threadInput: {
        readonly providerThread: ProviderThread;
        readonly modelSelection?: ModelSelection;
        readonly runtimePolicy?: ProviderAdapter.ProviderAdapterRuntimePolicy;
      }) {
        if (threadInput.providerThread.status === "error") {
          // A broken turn left this native history unusable; the caller recovers in a fresh session.
          return yield* new ProviderAdapter.ProviderAdapterProtocolError({
            driver,
            detail: "The native session history is unusable.",
          });
        }
        return yield* runtimeTransitionPermit.withPermit(
          Effect.gen(function* () {
            yield* awaitRuntimeTeardown();
            const sessionId = yield* nativeThreadId(driver, threadInput.providerThread);
            const previousItemIdentityVersion = itemIdentityVersionCell.value;
            useProviderThreadIdentity(threadInput.providerThread);
            const restorePreviousItemIdentity = Effect.sync(() => {
              itemIdentityVersionCell.value = previousItemIdentityVersion;
            });
            const restartAfterInterrupt = yield* restartRuntimeAfterTeardownIfRequired(
              threadInput.providerThread.appThreadId,
            ).pipe(Effect.tapError(() => restorePreviousItemIdentity));
            if ((yield* Ref.get(activeSessionId)) !== sessionId || restartAfterInterrupt) {
              yield* Ref.set(snapshot, emptySnapshotState());
              const activated = yield* activateSession(
                sessionId,
                threadInput.providerThread.appThreadId,
              ).pipe(Effect.tapError(() => restorePreviousItemIdentity));
              yield* Ref.set(activeSessionId, activated.sessionId);
              yield* Ref.set(loadingSessionId, null);
              yield* setActiveSessionSetup(activated);
              const nextSelection = threadInput.modelSelection ?? input.modelSelection;
              const nextRuntimePolicy = threadInput.runtimePolicy ?? input.runtimePolicy;
              yield* configureSession(activated, nextSelection, nextRuntimePolicy);
              yield* Ref.set(activeSelection, nextSelection);
              yield* Ref.set(activeInteractionMode, nextRuntimePolicy.interactionMode);
            }
            const now = yield* DateTime.now;
            return {
              ...threadInput.providerThread,
              providerSessionId: input.providerSessionId,
              status: "idle" as const,
              updatedAt: now,
            };
          }),
        );
      },
      (effect, threadInput) =>
        effect.pipe(
          Effect.mapError(
            (cause) =>
              new ProviderAdapter.ProviderAdapterResumeThreadError({
                driver,
                providerSessionId: input.providerSessionId,
                providerThreadId: threadInput.providerThread.id,
                cause,
              }),
          ),
        ),
    ),
    startTurn,
    ...(compactsContext
      ? {
          compactThread: Effect.fn("AcpAdapter.compactThread")(function* (
            turnInput: ProviderAdapter.ProviderAdapterTurnInput,
          ) {
            return yield* startTurn({
              ...turnInput,
              message: { ...turnInput.message, text: "/compact" },
            });
          }),
        }
      : {}),
    steerTurn: Effect.fn("AcpAdapter.steerTurn")(
      function* (turnInput) {
        if (steersWithPrompt) return yield* steerWithPrompt(turnInput);
        const steering = flavor.steering;
        // A text-only steer leaves attachments to the orchestrator's restart.
        if (
          steering === undefined ||
          (turnInput.message.attachments.length > 0 &&
            flavor.capabilities.turns.activeSteeringAcceptsAttachments === false)
        ) {
          return yield* new ProviderAdapter.ProviderAdapterSteerRunUnsupportedError({
            driver,
            providerThreadId: turnInput.providerThread.id,
          });
        }
        const context = yield* Ref.get(activeTurn);
        if (
          context === null ||
          context.finalized ||
          context.providerTurnId !== turnInput.providerTurnId
        ) {
          return yield* new ProviderAdapter.ProviderAdapterProtocolError({
            driver,
            detail: `Provider turn ${turnInput.providerTurnId} is not active and cannot be steered.`,
          });
        }
        // An agent that drops an early cancel drops an early steer too.
        const startHold = flavor.cancelAfterPromptStarts;
        if (startHold !== undefined) {
          yield* Deferred.await(context.promptStarted).pipe(
            Effect.timeoutOption(startHold.bound),
          );
        }
        const text = yield* providerMessageTextWithAttachmentPaths({
          text: turnInput.message.text,
          attachments: turnInput.message.attachments,
          resolveAttachmentPath: host.resolveAttachmentPath,
          resolveExtractedTextPath: host.resolveExtractedTextPath,
        });
        const images = yield* imageAttachmentBlocks(turnInput.message.attachments);
        const steerId = yield* steering.send(runtimeCell.value, context.nativeThreadId, text, images);
        if (steerId !== undefined) {
          const injected = steerInjection(steerId);
          // The agent reads a steer at its next step. One that lands after the last
          // step is dropped, and the turn settles right after; the orchestrator then
          // sends it as a follow-up. The bound keeps Stop from queueing behind a tool.
          const outcome = yield* Effect.raceFirst(
            Deferred.await(injected).pipe(Effect.as("injected" as const)),
            Deferred.await(context.promptWireSettled).pipe(Effect.as("settled" as const)),
          ).pipe(Effect.timeoutOption(STEER_DELIVERY_BOUND));
          steerInjections.delete(steerId);
          if (Option.contains(outcome, "settled") && !(yield* Deferred.isDone(injected))) {
            return yield* new ProviderAdapter.ProviderAdapterProtocolError({
              driver,
              detail: `Provider turn ${turnInput.providerTurnId} ended before it read the steering message.`,
            });
          }
        }
      },
      (effect, turnInput) =>
        effect.pipe(
          Effect.mapError((cause) =>
            cause._tag === "ProviderAdapterSteerRunUnsupportedError"
              ? cause
              : new ProviderAdapter.ProviderAdapterSteerRunError({
                  driver,
                  providerThreadId: turnInput.providerThread.id,
                  providerTurnId: turnInput.providerTurnId,
                  cause,
                }),
          ),
        ),
    ),
    // The held turn already waits on these commands; their tool calls carry no task id,
    // so any id matches while one runs on this thread.
    interruptTurn: Effect.fn("AcpAdapter.interruptTurn")(
      function* (turnInput: ProviderAdapter.ProviderAdapterInterruptInput) {
        return yield* Effect.uninterruptibleMask((restore) =>
          Effect.gen(function* () {
            yield* restore(runtimeTransitionPermit.take(1));
            // Stop's caller times out on this call. The transition runs in its own fiber so
            // a stalled hard teardown keeps its state and permit without holding the caller.
            const transitionFiber = yield* Effect.gen(function* () {
              const transition = yield* Effect.gen(function* () {
                const interruptContext = yield* Ref.get(activeTurn);
                if (
                  followsAgentWorkStateCell.value &&
                  turnInput.requestRuntimeRestart === true &&
                  (interruptContext === null ||
                    interruptContext.providerTurnId === turnInput.providerTurnId)
                ) {
                  // ACP cancel leaves native children alive; close confirms session-wide Stop.
                  pendingStopCloseTurnCell.value = interruptContext;
                  // Interruptible, or neither this timeout nor the caller's could end a hung close.
                  const closed = yield* restore(
                    runtimeCell.value
                      .closeSession()
                      .pipe(Effect.timeoutOption(ACP_STOP_CONFIRM_TIMEOUT_MS)),
                  ).pipe(
                    Effect.mapError(
                      (cause) =>
                        new ProviderAdapter.ProviderAdapterProtocolError({
                          driver,
                          detail:
                            "The agent refused to close its session; background work may still run",
                          cause,
                        }),
                    ),
                  );
                  if (Option.isNone(closed)) {
                    return yield* new ProviderAdapter.ProviderAdapterInterruptTimeoutError({
                      driver,
                      providerThreadId: turnInput.providerThread.id,
                      providerTurnId: turnInput.providerTurnId,
                      timeoutMs: ACP_STOP_CONFIRM_TIMEOUT_MS,
                    });
                  }
                  yield* runtimeCallbackPermit.withPermit(
                    Effect.gen(function* () {
                      // Callbacks can settle the turn while close is awaiting confirmation.
                      const context = yield* Ref.get(activeTurn);
                      const carryover = yield* Ref.get(carryoverSubagents);
                      yield* Ref.set(stoppedRunQuarantine, true);
                      yield* Ref.set(runtimeRestartRequired, true);
                      agentWorkCell.value = null;
                      agentRequests.clear();
                      nativeChildren.clear();
                      yield* quarantineStoppedRun();
                      if (context !== null) context.interrupted = true;
                      yield* cancelPendingRuntimeRequests();
                      yield* terminalizeCarryoverSubagents(carryover);
                      if (context !== null) {
                        yield* finalizeTurn(context, "interrupted");
                      }
                    }),
                  );
                  return undefined;
                }
                const softSteerCandidate =
                  flavor.preserveRuntimeOnSettledInterrupt === true &&
                  turnInput.requestRuntimeRestart !== true &&
                  interruptContext?.providerTurnId === turnInput.providerTurnId;
                // Native return can precede its callback; drain responses under the permit and check wire settlement before cancel.
                let settledSoftInterrupt = false;
                if (softSteerCandidate && interruptContext !== null) {
                  const promptSettledUnderPermit = yield* runtimeCallbackPermit.withPermit(
                    awaitAdmittedNativeResponses.pipe(
                      Effect.andThen(
                        Effect.sync(() => interruptContext.promptSettled === true),
                      ),
                    ),
                  );
                  const wireSettled = yield* Deferred.isDone(
                    interruptContext.promptWireSettled,
                  );
                  settledSoftInterrupt = promptSettledUnderPermit || wireSettled;
                }
                const restartRuntime =
                  !settledSoftInterrupt &&
                  (turnInput.requestRuntimeRestart === true ||
                    flavor.restartRuntimeOnEveryInterrupt === true);
                const hardRestart =
                  restartRuntime && flavor.terminateRuntimeProcessGroupOnInterrupt === true;
                if (hardRestart) {
                  const teardownState = yield* Ref.get(runtimeTeardownState);
                  if (teardownState._tag === "Failed") {
                    return yield* teardownState.error;
                  }
                  if (teardownState._tag === "InProgress") {
                    yield* Effect.logInfo(
                      "ACP interrupt awaiting in-progress hard teardown",
                      {
                        driver,
                        providerTurnId: turnInput.providerTurnId,
                      },
                    );
                    yield* Deferred.await(teardownState.completed);
                    return undefined;
                  }
                }
                const context = interruptContext;
                if (context?.providerTurnId !== turnInput.providerTurnId) {
                  // Contain orphan runtimes on Stop; session-wide teardown must not touch another active turn.
                  const containOrphanRuntime =
                    context === null &&
                    hardRestart &&
                    turnInput.requestRuntimeRestart === true;
                  yield* Effect.logWarning(
                    containOrphanRuntime
                      ? "ACP Stop raced a soft interrupt that cleared the turn; containing the orphan runtime"
                      : "ACP interrupt raced transport teardown or a prior Stop; treating as already interrupted",
                    {
                      driver,
                      requestedProviderTurnId: turnInput.providerTurnId,
                      activeProviderTurnId: context?.providerTurnId ?? null,
                      hardRestart,
                      requestRuntimeRestart: turnInput.requestRuntimeRestart === true,
                      teardownState: (yield* Ref.get(runtimeTeardownState))._tag,
                    },
                  );
                  if (containOrphanRuntime) {
                    const teardownBarrier = yield* Deferred.make<
                      void,
                      ProviderAdapter.ProviderAdapterProtocolError
                    >();
                    yield* runtimeCallbackPermit.withPermit(
                      Effect.gen(function* () {
                        yield* awaitAdmittedNativeResponses;
                        const stoppedGeneration = yield* Ref.get(runtimeCallbackGeneration);
                        yield* quarantineNativeTransportAtGeneration(stoppedGeneration);
                        yield* Ref.set(runtimeTeardownState, {
                          _tag: "InProgress",
                          completed: teardownBarrier,
                        });
                        yield* advanceRuntimeCallbackGeneration;
                      }),
                    );
                    const orphanCarryover = yield* Ref.getAndSet(carryoverSubagents, null);
                    yield* quarantineStoppedRun();
                    yield* cancelPendingRuntimeRequests();
                    yield* terminalizeCarryoverSubagents(orphanCarryover);
                    if (runtimeCell.value.terminateProcessGroup === undefined) {
                      const error = new ProviderAdapter.ProviderAdapterProtocolError({
                        driver,
                        detail:
                          "ACP runtime does not expose its required process-group teardown; the session is poisoned",
                      });
                      yield* Ref.set(runtimeTeardownState, { _tag: "Failed", error });
                      yield* Deferred.fail(teardownBarrier, error).pipe(Effect.ignore);
                      return yield* error;
                    }
                    const teardownExit = yield* runtimeCell.value.terminateProcessGroup.pipe(
                      Effect.exit,
                    );
                    if (Exit.isFailure(teardownExit)) {
                      const error = new ProviderAdapter.ProviderAdapterProtocolError({
                        driver,
                        detail:
                          "ACP orphan runtime process-group teardown failed; the session is poisoned",
                        payload: Cause.squash(teardownExit.cause),
                      });
                      yield* Ref.set(runtimeTeardownState, { _tag: "Failed", error });
                      yield* Deferred.fail(teardownBarrier, error).pipe(Effect.ignore);
                      return yield* error;
                    }
                    yield* Ref.set(runtimeRestartRequired, true);
                    yield* Ref.set(runtimeTeardownState, { _tag: "Idle" });
                    yield* Deferred.succeed(teardownBarrier, undefined).pipe(Effect.ignore);
                  }
                  return undefined;
                }
                const teardownBarrier = hardRestart
                  ? yield* Deferred.make<void, ProviderAdapter.ProviderAdapterProtocolError>()
                  : null;
                if (teardownBarrier !== null) {
                  yield* runtimeCallbackPermit.withPermit(
                    Effect.gen(function* () {
                      yield* awaitAdmittedNativeResponses;
                      const stoppedGeneration = yield* Ref.get(runtimeCallbackGeneration);
                      yield* quarantineNativeTransportAtGeneration(stoppedGeneration);
                      yield* Ref.set(runtimeTeardownState, {
                        _tag: "InProgress",
                        completed: teardownBarrier,
                      });
                      yield* advanceRuntimeCallbackGeneration;
                    }),
                  );
                }
                return {
                  context,
                  restartRuntime,
                  hardRestart,
                  teardownBarrier,
                  settledSoftInterrupt,
                };
              }).pipe(
                Effect.ensuring(
                  Effect.sync(() => {
                    pendingStopCloseTurnCell.value = null;
                  }),
                ),
              );
              if (transition === undefined) return;
              const {
                context,
                restartRuntime,
                hardRestart,
                teardownBarrier,
                settledSoftInterrupt,
              } = transition;
              const poisonTeardown = Effect.fnUntraced(function* (
                detail: string,
                payload?: unknown,
              ) {
                const error = new ProviderAdapter.ProviderAdapterProtocolError({
                  driver,
                  detail,
                  ...(payload === undefined ? {} : { payload }),
                });
                yield* Ref.set(runtimeTeardownState, { _tag: "Failed", error });
                yield* Deferred.fail(teardownBarrier!, error).pipe(Effect.ignore);
                return error;
              });
              const runTransition = Effect.gen(function* () {
                context.interrupted = true;
                if (hardRestart || turnInput.requestRuntimeRestart === true) {
                  yield* quarantineStoppedRun();
                }
                yield* cancelPendingRuntimeRequests();
                // Finalize before killing so projection catches up and concurrent interrupts see activeTurn cleared.
                if (
                  (hardRestart || context.promptSettled || settledSoftInterrupt) &&
                  !context.finalized
                ) {
                  yield* finalizeTurn(context, "interrupted");
                }
                if (hardRestart) {
                  if (runtimeCell.value.terminateProcessGroup === undefined) {
                    return yield* poisonTeardown(
                      "ACP runtime does not expose its required process-group teardown; the session is poisoned",
                    ).pipe(Effect.flatMap(Effect.fail));
                  }
                  const teardownExit = yield* runtimeCell.value.terminateProcessGroup!.pipe(
                    Effect.exit,
                  );
                  if (Exit.isFailure(teardownExit)) {
                    return yield* poisonTeardown(
                      "ACP runtime process-group teardown failed; the session is poisoned",
                      Cause.squash(teardownExit.cause),
                    ).pipe(Effect.flatMap(Effect.fail));
                  }
                  yield* Ref.set(runtimeRestartRequired, true);
                  yield* Ref.set(runtimeTeardownState, { _tag: "Idle" });
                  yield* Deferred.succeed(teardownBarrier!, undefined).pipe(Effect.ignore);
                } else {
                  // Settled soft interrupts have no prompt to cancel; cancel could kill background subagents.
                  if (!settledSoftInterrupt && (yield* promptStillRunsAfterHold(context))) {
                    yield* runtimeCell.value.cancel;
                  }
                  if (restartRuntime && flavor.restartRuntimeAfterInterrupt === true) {
                    yield* Ref.set(runtimeRestartRequired, true);
                  }
                }
                const stopped = yield* Deferred.await(context.completed).pipe(
                  Effect.timeoutOption(ACP_STOP_CONFIRM_TIMEOUT_MS),
                );
                // The turn stays open: the agent may still be working, and the user
                // decides whether to Force stop it.
                if (Option.isNone(stopped)) {
                  return yield* new ProviderAdapter.ProviderAdapterInterruptTimeoutError({
                    driver,
                    providerThreadId: turnInput.providerThread.id,
                    providerTurnId: turnInput.providerTurnId,
                    timeoutMs: ACP_STOP_CONFIRM_TIMEOUT_MS,
                  });
                }
              });
              if (!hardRestart) {
                return yield* restore(runTransition);
              }
              return yield* runTransition.pipe(
                Effect.catchCause((cause) =>
                  Effect.gen(function* () {
                    const state = yield* Ref.get(runtimeTeardownState);
                    if (state._tag === "InProgress") {
                      yield* poisonTeardown(
                        "ACP hard teardown failed unexpectedly; the session is poisoned",
                        Cause.squash(cause),
                      );
                    }
                    return yield* Effect.failCause(cause);
                  }),
                ),
              );
            }).pipe(
              Effect.ensuring(runtimeTransitionPermit.release(1)),
              Effect.forkIn(sessionScope, { startImmediately: true, uninterruptible: true }),
            );
            return yield* restore(Fiber.join(transitionFiber)).pipe(
              Effect.onInterrupt(() =>
                Fiber.interrupt(transitionFiber).pipe(Effect.forkDetach, Effect.asVoid),
              ),
            );
          }),
        );
      },
      (effect, turnInput) =>
        effect.pipe(
          Effect.mapError((cause) =>
            cause._tag === "ProviderAdapterInterruptTimeoutError"
              ? cause
              : new ProviderAdapter.ProviderAdapterInterruptError({
                  driver,
                  providerThreadId: turnInput.providerThread.id,
                  providerTurnId: turnInput.providerTurnId,
                  cause,
                }),
          ),
        ),
    ),
    respondToRuntimeRequest: (requestInput) =>
      Effect.uninterruptibleMask((restore) =>
        Effect.gen(function* () {
          yield* restore(runtimeTransitionPermit.take(1));
          return yield* Effect.gen(function* () {
            yield* awaitRuntimeTeardown();
            const generation = yield* Ref.get(runtimeCallbackGeneration);
            const pending = (yield* Ref.get(pendingRuntimeRequests)).get(
              String(requestInput.requestId),
            );
            if (pending === undefined || pending.generation !== generation) {
              return yield* new ProviderAdapter.ProviderAdapterProtocolError({
                driver,
                detail: `No pending ACP runtime request ${requestInput.requestId}`,
              });
            }
            const settled =
              pending.type === "user_input"
                ? yield* Deferred.succeed(pending.answers, requestInput.answers ?? null)
                : requestInput.decision === undefined
                  ? yield* new ProviderAdapter.ProviderAdapterProtocolError({
                      driver,
                      detail: `ACP approval request ${requestInput.requestId} requires a decision`,
                    })
                  : yield* Deferred.succeed(pending.decision, requestInput.decision);
            if (!settled) {
              return yield* new ProviderAdapter.ProviderAdapterProtocolError({
                driver,
                detail: `ACP runtime request ${requestInput.requestId} was already resolved`,
              });
            }
            yield* awaitNativeResponseAcknowledgements([
              [pending.transportRequestId, pending.nativeResponseAcknowledgement],
            ]);
            yield* Deferred.await(pending.nativeResponseAcknowledgement);
          }).pipe(Effect.ensuring(runtimeTransitionPermit.release(1)));
        }),
      ).pipe(
        Effect.mapError(
          (cause) =>
            new ProviderAdapter.ProviderAdapterRuntimeRequestResponseError({
              driver,
              requestId: requestInput.requestId,
              cause,
            }),
        ),
      ),
    rollbackThread: (rollbackInput) =>
      runtimeTransitionPermit
        .withPermit(
          Effect.gen(function* () {
            const currentTurn = yield* Ref.get(activeTurn);
            if (currentTurn !== null) {
              return yield* new ProviderAdapter.ProviderAdapterProtocolError({
                driver,
                detail: `Cannot roll back ACP provider thread ${rollbackInput.providerThread.id} while turn ${currentTurn.providerTurnId} is active`,
              });
            }
            yield* awaitRuntimeTeardown();
            itemIdentityVersionCell.value = 2;
            prepareTerminalEnvironment(
              acpThreadEnvironment(rollbackInput.providerThread.appThreadId),
            );
            const replacement = yield* startReplacementAcpRuntime(
              rollbackInput.providerThread.appThreadId,
              (candidate) =>
                commitReplacementSession(rollbackInput.providerThread.appThreadId, candidate),
            ).pipe(Effect.retry({ times: 1 }));
            const now = yield* DateTime.now;
            return {
              providerThread: {
                ...rollbackInput.providerThread,
                nativeThreadRef: {
                  driver,
                  nativeId: replacement.sessionId,
                  strength: "strong" as const,
                },
                nativeConversationHeadRef: null,
                nativeMetadata: {
                  ...rollbackInput.providerThread.nativeMetadata,
                  itemIdentityVersion: 2 as const,
                },
                status: "idle" as const,
                updatedAt: now,
              },
              messages: [],
              runtimeRequests: [],
            };
          }),
        )
        .pipe(
          Effect.mapError(
            (cause) =>
              new ProviderAdapter.ProviderAdapterRollbackThreadError({
                driver,
                providerThreadId: rollbackInput.providerThread.id,
                checkpointId: rollbackInput.target.checkpointId,
                cause,
              }),
          ),
        ),
  };
  return { canReportBackgroundWork, sessionHasPendingBackgroundWork, sessionRuntime };
});
