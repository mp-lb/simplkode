import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Ref from "effect/Ref";
import * as Scope from "effect/Scope";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import type * as EffectAcpErrors from "@mp-lb/simplkode-effect-acp/errors";
import type * as EffectAcpSchema from "@mp-lb/simplkode-effect-acp/compat";
import type * as AcpSessionRuntime from "../../AcpSessionRuntime.ts";
import type { ThreadId } from "@mp-lb/simplkode-contracts";
import { AgentScope, AgentScopeThreadId } from "@mp-lb/simplkode-shared/AgentScope";
import { unreadToolCallUpdate } from "../../runtimeModel.ts";
import { makeProviderFailure } from "@mp-lb/simplkode-provider-core/server/failure";
import { acpOrchestrationMcpServers } from "../mcp.ts";
import { acpThreadEnvironment } from "../threads.ts";
import { emptySnapshotState } from "../sessionState.ts";
import { acpSubagentStatusIsTerminal } from "../subagents.ts";
import { toolStatus } from "../tools.ts";
import type { AcpAdapterRuntimeInput } from "../flavor.ts";
import type { AcpSessionInput } from "../adapterContext.ts";
import type { AcpSessionTerminals } from "./terminals.ts";
import type { AcpSessionState } from "./state.ts";
import type { AcpSessionConfiguration } from "./configuration.ts";
import type { AcpSessionTransport } from "./transport.ts";
import type { AcpSessionSubagentTranscripts } from "./subagentTranscripts.ts";
import type { AcpSessionBackgroundWork } from "./backgroundWork.ts";
import type { AcpSessionNativeChildren } from "./nativeChildren.ts";
import type { AcpSessionTurns } from "./turns.ts";
import type { AcpSessionAgentRequests } from "./agentRequests.ts";
import type { AcpSessionUpdates } from "./updates.ts";
import type { AcpSessionApprovals } from "./approvals.ts";
import type { AcpSessionRuntimeHandlers } from "./runtimeHandlers.ts";

/** The ACP runtime process: spawning, restarting and replacing it, and handling its exit. */
export const makeAcpSessionRuntimeProcess = (
  ctx: AcpSessionInput
    & AcpSessionTerminals
    & AcpSessionState
    & AcpSessionConfiguration
    & AcpSessionTransport
    & AcpSessionSubagentTranscripts
    & AcpSessionBackgroundWork
    & AcpSessionNativeChildren
    & AcpSessionTurns
    & AcpSessionAgentRequests
    & AcpSessionUpdates
    & AcpSessionApprovals
    & AcpSessionRuntimeHandlers,
) => {
  const {
    activeInteractionMode,
    activeSelection,
    activeSessionId,
    activeSessionSetup,
    activeTurn,
    agentRequests,
    agentScope,
    agentWorkCell,
    allocateRuntimeCallbackGeneration,
    awaitAdmittedNativeResponses,
    cancelPendingRuntimeRequests,
    carryoverSubagents,
    childProcessSpawner,
    clientTerminals,
    closeAgentRequest,
    compactionMarkers,
    completedCompactionIds,
    continuationGeneration,
    continuationPermit,
    continuationRequested,
    detachedBackgroundCommands,
    driver,
    emitNativeResponseLifecycle,
    emitToolCell,
    endedBackgroundTaskIds,
    finalizeTurn,
    flavor,
    followsAgentWorkStateCell,
    handledBackgroundTaskIdsInActiveTurn,
    hasDeferredBackgroundWork,
    input,
    lastTurnRoute,
    loadingSessionId,
    mcpSessions,
    midTurnUnreportedCompletedTaskIds,
    nativeChildren,
    nativeLogging,
    nativeResponseAcknowledgements,
    noWakeReports,
    openAgentRequestsCell,
    prepareTerminalEnvironment,
    projectAcpRuntimeSessionUpdate,
    projectAcpRuntimeSessionUpdateEffect,
    promptInactivityTimeoutMillis,
    promptRuntimeInstructions,
    publishNativeChildStatus,
    quarantineNativeTransportAtGeneration,
    random,
    rememberTerminalEnvironment,
    resetPublishedCatalogKey,
    runRuntimeCallbackAtGeneration,
    runningBackgroundTaskIds,
    runtimeCallbackGeneration,
    runtimeCallbackPermit,
    runtimeCell,
    runtimeRestartRequired,
    runtimeScopeCell,
    setActiveSessionSetup,
    snapshot,
    stopSubagentTranscriptFollower,
    stoppedRunQuarantine,
    suppressPostSettleMonitorPrompt,
    terminalizeOpenForegroundTools,
    unreadToolCalls,
    wakeBuffer,
    wakeReports,
    wireAcpRuntimeHandlers,
    wireAcpRuntimeTerminalHandlers,
  } = ctx;
  const handleRuntimeTerminationAtGeneration = (runtimeGeneration: number) =>
    runRuntimeCallbackAtGeneration(
      runtimeGeneration,
      Effect.gen(function* () {
        yield* Ref.set(runtimeRestartRequired, true);
        if (!followsAgentWorkStateCell.value) {
          // An open prompt fails with its transport. A turn held open for a running tool
          // has no prompt, so nothing else ends it.
          const held = yield* Ref.get(activeTurn);
          if (
            flavor.toolOutlivesPrompt === undefined ||
            held === null ||
            !held.promptSettled ||
            held.finalized ||
            !hasDeferredBackgroundWork(held)
          )
            return;
          for (const tool of held.tools.values()) {
            const status = toolStatus(tool.status);
            if (status === "pending" || status === "running" || status === "waiting") {
              yield* emitToolCell.value(held, tool, "failed");
            }
          }
          yield* finalizeTurn(
            held,
            "failed",
            makeProviderFailure({ class: "transport_error" }),
          );
          return;
        }
        agentWorkCell.value = { sessionUpdate: "state_update", state: "idle", stopReason: "error" };
        for (const child of nativeChildren.values()) {
          if (child.status !== "running") continue;
          child.status = "failed";
          child.result = null;
        }
        for (const child of nativeChildren.values()) {
          if (
            child.subagent === undefined ||
            acpSubagentStatusIsTerminal(child.subagent.task.status)
          )
            continue;
          child.result = null;
          yield* publishNativeChildStatus(child, "failed");
        }
        agentRequests.clear();
        yield* Ref.set(wakeBuffer, []);
        yield* Ref.set(continuationRequested, false);
        yield* cancelPendingRuntimeRequests();
        const context = yield* Ref.get(activeTurn);
        if (context !== null) {
          if (!context.finalized && !context.interrupted) {
            yield* terminalizeOpenForegroundTools(context, "failed");
          }
          yield* finalizeTurn(
            context,
            "failed",
            makeProviderFailure({ class: "transport_error" }),
          );
        }
      }),
    ).pipe(Effect.asVoid);
  // A tool-call notification that was dropped may have named a path, so the calls it
  // could describe are recorded before the next message is read.
  const noteUndecodableNotification = Effect.fn("AcpAdapter.noteUndecodableNotification")(
    function* (method: string, payload: unknown) {
      const unread = unreadToolCallUpdate(method, payload);
      if (unread === undefined) return;
      const fromRootSession =
        unread.sessionId === undefined ||
        unread.sessionId === (yield* Ref.get(activeSessionId));
      unreadToolCalls.add(
        unread,
        fromRootSession ? ((yield* Ref.get(activeTurn))?.tools.keys() ?? []) : [],
      );
    },
  );
  const makeRuntimeInput = (
    runtimeGeneration: number,
    agentRequests: Set<string>,
    processEnvironment: NodeJS.ProcessEnv | undefined,
    mcpServers: ReadonlyArray<EffectAcpSchema.McpServer>,
    resumeSessionId?: string,
    onTermination: AcpAdapterRuntimeInput["onTermination"] = () =>
      handleRuntimeTerminationAtGeneration(runtimeGeneration),
  ): AcpAdapterRuntimeInput => {
    return {
      cwd: input.runtimePolicy.cwd ?? process.cwd(),
      runtimePolicy: input.runtimePolicy,
      ...(input.runtimePolicy.workspace === undefined
        ? {}
        : { extraRoots: input.runtimePolicy.workspace.extraRoots }),
      mcpServers,
      ...(processEnvironment === undefined ? {} : { processEnvironment }),
      ...(resumeSessionId === undefined ? {} : { resumeSessionId }),
      interruptPromptOnCancel: flavor.interruptPromptOnCancel ?? false,
      clientCapabilities: {
        fs: {
          readTextFile: flavor.clientFileSystem !== undefined,
          writeTextFile: flavor.clientFileSystem?.writeTextFile !== undefined,
        },
        terminal: clientTerminals !== undefined,
        elicitation: { form: {}, ...(flavor.onUrlElicitation ? { url: {} } : {}) },
        ...(flavor.clientCapabilitiesMeta ? { _meta: flavor.clientCapabilitiesMeta } : {}),
      },
      clientInfo: { name: "simplkode", version: "0.0.0" },
      onTermination: (error) =>
        Effect.sync(() => agentRequests.clear()).pipe(Effect.andThen(onTermination(error))),
      ...(promptInactivityTimeoutMillis === undefined
        ? {}
        : {
            onIncomingRequest: (requestId: string) =>
              Effect.sync(() => {
                agentRequests.add(requestId);
              }),
          }),
      onUndecodableNotification: noteUndecodableNotification,
      onOutgoingResponseFailure: (requestId, error) =>
        Ref.modify(nativeResponseAcknowledgements, (current) => {
          const entry = current.get(requestId);
          if (entry === undefined || entry.generation !== runtimeGeneration) {
            return [
              emitNativeResponseLifecycle({
                type: "late_noop",
                generation: runtimeGeneration,
                requestId,
              }),
              current,
            ] as const;
          }
          const updated = new Map(current);
          updated.delete(requestId);
          return [
            Deferred.fail(entry.acknowledgement, error).pipe(
              Effect.andThen(
                emitNativeResponseLifecycle({
                  type: "removed",
                  generation: runtimeGeneration,
                  requestId,
                }),
              ),
              Effect.asVoid,
            ),
            updated,
          ] as const;
        }).pipe(Effect.flatten, Effect.andThen(closeAgentRequest(agentRequests, requestId))),
      onOutgoingResponse: (requestId) =>
        Ref.modify(nativeResponseAcknowledgements, (current) => {
          const entry = current.get(requestId);
          if (entry === undefined || entry.generation !== runtimeGeneration) {
            return [
              emitNativeResponseLifecycle({
                type: "late_noop",
                generation: runtimeGeneration,
                requestId,
              }),
              current,
            ] as const;
          }
          const updated = new Map(current);
          updated.delete(requestId);
          return [
            Deferred.succeed(entry.acknowledgement, undefined).pipe(
              Effect.andThen(
                emitNativeResponseLifecycle({
                  type: "removed",
                  generation: runtimeGeneration,
                  requestId,
                }),
              ),
              Effect.asVoid,
            ),
            updated,
          ] as const;
        }).pipe(Effect.flatten, Effect.andThen(closeAgentRequest(agentRequests, requestId))),
      ...(nativeLogging?.requestLogger === undefined
        ? {}
        : { requestLogger: nativeLogging.requestLogger }),
      protocolLogging: nativeLogging?.protocolLogging ?? {
        logIncoming: false,
        logOutgoing: false,
        logger: () => Effect.void,
      },
    };
  };

  const readMcpServers = (threadId: ThreadId | null) =>
    threadId === null
      ? Effect.succeed<ReadonlyArray<EffectAcpSchema.McpServer>>([])
      : mcpSessions.read(threadId).pipe(Effect.map(acpOrchestrationMcpServers));

  const spawnAcpRuntime = Effect.fnUntraced(function* (
    threadId: ThreadId | null,
    resumeSessionId?: string,
  ) {
    if (runtimeScopeCell.value !== undefined) {
      yield* Scope.close(runtimeScopeCell.value, Exit.void);
    }
    runtimeScopeCell.value = yield* Scope.make();
    const runtimeGeneration = yield* Ref.get(runtimeCallbackGeneration);
    const mcpServers = yield* readMcpServers(threadId);
    openAgentRequestsCell.value = new Set();
    runtimeCell.value = yield* flavor
      .makeRuntime(
        makeRuntimeInput(
          runtimeGeneration,
          openAgentRequestsCell.value,
          acpThreadEnvironment(threadId),
          mcpServers,
          resumeSessionId,
        ),
      )
      .pipe(
        Effect.provideService(Scope.Scope, runtimeScopeCell.value),
        Effect.provideService(SecureRandom.SecureRandom, random),
        Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, childProcessSpawner),
        Effect.provideService(AgentScope, agentScope),
        Effect.provideService(AgentScopeThreadId, threadId ?? undefined),
      );
  });

  const startAcpRuntime = Effect.fnUntraced(function* (
    threadId: ThreadId | null,
    resumeSessionId?: string,
  ) {
    if (resumeSessionId !== undefined) yield* Ref.set(loadingSessionId, resumeSessionId);
    const startup = Effect.gen(function* () {
      yield* spawnAcpRuntime(threadId, resumeSessionId);
      yield* wireAcpRuntimeHandlers(runtimeCell.value, yield* Ref.get(runtimeCallbackGeneration));
      return yield* runtimeCell.value.start();
    });
    return yield* (flavor.withRuntimeStartup?.(startup) ?? startup).pipe(
      Effect.onError(() => Ref.set(loadingSessionId, null)),
    );
  });

  const restartAcpRuntime = Effect.fnUntraced(function* (threadId: ThreadId | null) {
    yield* spawnAcpRuntime(threadId);
    yield* wireAcpRuntimeHandlers(runtimeCell.value, yield* Ref.get(runtimeCallbackGeneration));
  });

  const startReplacementAcpRuntime = Effect.fnUntraced(function* (
    threadId: ThreadId | null,
    commitSessionState: (
      replacement: AcpSessionRuntime.AcpSessionRuntimeStartResult,
    ) => Effect.Effect<void>,
  ) {
    const previousScope = runtimeScopeCell.value;
    const previousGeneration = yield* Ref.get(runtimeCallbackGeneration);
    yield* runtimeCallbackPermit.withPermit(awaitAdmittedNativeResponses);

    // Keep live callbacks active until replacement startup succeeds.
    const replacementGeneration = yield* allocateRuntimeCallbackGeneration;
    const replacementScope = yield* Scope.make();
    const replacementAgentRequests = new Set<string>();
    type CandidateLifecycle =
      | { readonly _tag: "Starting" }
      | { readonly _tag: "Terminated"; readonly error: EffectAcpErrors.AcpError }
      | { readonly _tag: "Committed" };
    const candidateLifecycle = yield* Ref.make<CandidateLifecycle>({ _tag: "Starting" });
    const handleCandidateTermination: AcpAdapterRuntimeInput["onTermination"] = (error) =>
      Ref.modify(
        candidateLifecycle,
        (current): readonly [Effect.Effect<void>, CandidateLifecycle] => {
          if (current._tag === "Committed") {
            return [handleRuntimeTerminationAtGeneration(replacementGeneration), current];
          }
          return [
            Effect.void,
            current._tag === "Terminated"
              ? current
              : ({ _tag: "Terminated", error } as const),
          ];
        },
      ).pipe(Effect.flatten);
    const stagedSessionUpdates: Array<EffectAcpSchema.SessionNotification> = [];
    let handleCandidateSessionUpdate: (
      notification: EffectAcpSchema.SessionNotification,
    ) => Effect.Effect<void, EffectAcpErrors.AcpError> = (notification) =>
      Effect.sync(() => {
        stagedSessionUpdates.push(notification);
      });
    const startup = Effect.gen(function* () {
      const mcpServers = yield* readMcpServers(threadId);
      const replacementRuntime = yield* flavor
        .makeRuntime(
          makeRuntimeInput(
            replacementGeneration,
            replacementAgentRequests,
            acpThreadEnvironment(threadId),
            mcpServers,
            undefined,
            handleCandidateTermination,
          ),
        )
        .pipe(
          Effect.provideService(Scope.Scope, replacementScope),
          Effect.provideService(SecureRandom.SecureRandom, random),
          Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, childProcessSpawner),
          Effect.provideService(AgentScope, agentScope),
          Effect.provideService(AgentScopeThreadId, threadId ?? undefined),
        );
      yield* replacementRuntime.handleSessionUpdate((notification) =>
        Effect.suspend(() => handleCandidateSessionUpdate(notification)),
      );
      const started = yield* replacementRuntime.start();
      return { replacementRuntime, started };
    });
    const replacementExit = yield* Effect.exit(
      (flavor.withRuntimeStartup?.(startup) ?? startup).pipe(
        Effect.onInterrupt(() =>
          Scope.close(replacementScope, Exit.void).pipe(Effect.ignore),
        ),
      ),
    );
    if (Exit.isFailure(replacementExit)) {
      yield* runtimeCallbackPermit.withPermit(
        quarantineNativeTransportAtGeneration(replacementGeneration),
      );
      yield* Scope.close(replacementScope, Exit.void).pipe(Effect.ignore);
      return yield* Effect.failCause(replacementExit.cause);
    }

    yield* runtimeCallbackPermit
      .withPermit(
        Effect.uninterruptible(
          Effect.gen(function* () {
            yield* awaitAdmittedNativeResponses;
            yield* wireAcpRuntimeHandlers(
              replacementExit.value.replacementRuntime,
              replacementGeneration,
              {
                sessionUpdates: false,
                terminals: false,
                scope: replacementScope,
              },
            );
            const lifecycle = yield* Ref.modify(
              candidateLifecycle,
              (current): readonly [CandidateLifecycle, CandidateLifecycle] =>
                current._tag === "Terminated"
                  ? [current, current]
                  : [{ _tag: "Committed" }, { _tag: "Committed" }],
            );
            if (lifecycle._tag === "Terminated") {
              return yield* lifecycle.error;
            }
            yield* quarantineNativeTransportAtGeneration(previousGeneration);
            runtimeCell.value = replacementExit.value.replacementRuntime;
            runtimeScopeCell.value = replacementScope;
            openAgentRequestsCell.value = replacementAgentRequests;
            yield* Ref.set(runtimeCallbackGeneration, replacementGeneration);
            prepareTerminalEnvironment(
              acpThreadEnvironment(threadId),
              replacementExit.value.started.sessionId,
            );
            yield* wireAcpRuntimeTerminalHandlers(replacementExit.value.replacementRuntime);
            yield* commitSessionState(replacementExit.value.started);
            while (true) {
              const buffered = stagedSessionUpdates.splice(0, stagedSessionUpdates.length);
              if (buffered.length === 0) {
                handleCandidateSessionUpdate = (notification) =>
                  projectAcpRuntimeSessionUpdate(replacementGeneration, notification);
                break;
              }
              yield* Effect.forEach(
                buffered,
                (notification) =>
                  projectAcpRuntimeSessionUpdateEffect(notification).pipe(
                    Effect.catchCause((cause) =>
                      Effect.logError("failed to replay staged ACP session update", {
                        driver,
                        cause,
                      }),
                    ),
                  ),
                { discard: true },
              );
            }
            yield* cancelPendingRuntimeRequests();
            if (previousScope !== undefined) {
              yield* Scope.close(previousScope, Exit.void).pipe(
                Effect.catchCause((cause) =>
                  Effect.logError("failed to close replaced ACP runtime scope", {
                    driver,
                    cause,
                  }),
                ),
              );
            }
          }),
        ),
      )
      .pipe(
        Effect.onExit((exit) =>
          Exit.isFailure(exit)
            ? Ref.get(candidateLifecycle).pipe(
                Effect.flatMap((lifecycle) =>
                  lifecycle._tag === "Committed"
                    ? Effect.void
                    : Scope.close(replacementScope, Exit.void).pipe(Effect.ignore),
                ),
              )
            : Effect.void,
        ),
      );
    return replacementExit.value.started;
  });

  const commitReplacementSession = Effect.fn("AcpAdapter.commitReplacementSession")(
    function* (
      threadId: ThreadId | null,
      candidate: AcpSessionRuntime.AcpSessionRuntimeStartResult,
    ) {
      rememberTerminalEnvironment(candidate.sessionId, acpThreadEnvironment(threadId));
      yield* Ref.set(runtimeRestartRequired, false);
      yield* Ref.set(activeSessionId, candidate.sessionId);
      yield* setActiveSessionSetup(candidate);
      yield* Ref.set(activeSelection, null);
      yield* Ref.set(activeInteractionMode, null);
      yield* Ref.set(promptRuntimeInstructions, new Map());
      yield* Ref.set(compactionMarkers, new Map());
      yield* Ref.set(completedCompactionIds, new Set());
      yield* Ref.set(snapshot, emptySnapshotState());
      yield* continuationPermit.withPermit(
        Effect.gen(function* () {
          yield* Ref.update(continuationGeneration, (value) => value + 1);
          yield* Ref.set(stoppedRunQuarantine, false);
          yield* Ref.set(wakeBuffer, []);
          yield* Ref.set(wakeReports, noWakeReports);
          yield* Ref.set(continuationRequested, false);
          yield* Ref.set(runningBackgroundTaskIds, new Set());
          yield* Ref.set(detachedBackgroundCommands, new Map());
          yield* Ref.set(endedBackgroundTaskIds, new Set());
          yield* Ref.set(midTurnUnreportedCompletedTaskIds, new Set());
          yield* Ref.set(handledBackgroundTaskIdsInActiveTurn, new Set());
          const previousCarryover = yield* Ref.getAndSet(carryoverSubagents, null);
          if (previousCarryover !== null) {
            yield* Effect.forEach(
              previousCarryover.subagents,
              stopSubagentTranscriptFollower,
              { discard: true },
            );
          }
          yield* Ref.set(suppressPostSettleMonitorPrompt, false);
          yield* Ref.set(lastTurnRoute, null);
        }),
      );
    },
  );

  const restartRuntimeAfterTeardownIfRequired = Effect.fnUntraced(function* (
    threadId: ThreadId | null,
  ) {
    const restartRequired = yield* Ref.get(runtimeRestartRequired);
    if (!restartRequired) return false;
    yield* restartAcpRuntime(threadId);
    yield* Ref.set(runtimeRestartRequired, false);
    yield* Ref.set(activeSessionId, null);
    yield* Ref.set(activeSessionSetup, null);
    yield* resetPublishedCatalogKey;
    yield* Ref.set(activeSelection, null);
    yield* Ref.set(activeInteractionMode, null);
    // A failed prompt may have been dropped, so the fresh runtime sends the notes again.
    yield* Ref.set(promptRuntimeInstructions, new Map());
    yield* Ref.set(compactionMarkers, new Map());
    yield* Ref.set(completedCompactionIds, new Set());
    yield* Ref.set(snapshot, emptySnapshotState());
    return true;
  });
  return {
    handleRuntimeTerminationAtGeneration,
    noteUndecodableNotification,
    makeRuntimeInput,
    spawnAcpRuntime,
    startAcpRuntime,
    restartAcpRuntime,
    startReplacementAcpRuntime,
    commitReplacementSession,
    restartRuntimeAfterTeardownIfRequired,
  };
};

export type AcpSessionRuntimeProcess = ReturnType<typeof makeAcpSessionRuntimeProcess>;
