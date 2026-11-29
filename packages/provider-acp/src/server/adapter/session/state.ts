import * as Deferred from "effect/Deferred";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import * as Scope from "effect/Scope";
import * as Semaphore from "effect/Semaphore";
import * as SubscriptionRef from "effect/SubscriptionRef";
import type * as EffectAcpErrors from "@mp-lb/simplcode-effect-acp/errors";
import type * as EffectAcpSchema from "@mp-lb/simplcode-effect-acp/compat";
import type * as AcpSessionRuntime from "../../AcpSessionRuntime.ts";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import type {
  ModelSelection,
  ProviderInteractionMode,
  ProviderThread,
  ProviderThreadId,
  ProviderThreadNativeMetadata,
  ThreadId,
  ThreadTokenUsageSnapshot,
} from "@mp-lb/simplcode-contracts";
import { type AcpToolCallState, makeAcpUnreadToolCalls } from "../../runtimeModel.ts";
import { makeAcpClientPolicyGrants } from "../../clientPolicy.ts";
import type { BackgroundWorkReport } from "@mp-lb/simplcode-provider-core/server/notification";
import {
  type AcpRuntimeTeardownState,
  type ActiveAcpTurn,
  emptySnapshotState,
} from "../sessionState.ts";
import type {
  AcpCarryoverSubagents,
  AcpNativeChildSession,
  ActiveAcpSubagent,
} from "../subagents.ts";
import type { PendingRuntimeRequest } from "../approvals.ts";
import type { ProjectedToolStatus } from "../tools.ts";
import type { AcpSessionInput } from "../adapterContext.ts";

/**
 * The session's records: its turn, native sessions, configuration, runtime generations, wakes,
 * continuations and background tasks.
 */
export const makeAcpSessionState = Effect.fnUntraced(function* (ctx: AcpSessionInput) {
  const { flavor, input, options } = ctx;
  // Client terminals run with server privileges; apply turn policy and prior user approvals.
  const clientPolicyGrants = makeAcpClientPolicyGrants();
  const latestRuntimePolicyCell: { value: ProviderAdapter.ProviderAdapterRuntimePolicy } = { value: input.runtimePolicy };
  const events = yield* Queue.unbounded<ProviderAdapter.ProviderAdapterEvent>();
  const activeTurn = yield* Ref.make<ActiveAcpTurn | null>(null);
  // Keyed by the agent's steer id; an injection can arrive before its send returns.
  const steerInjections = new Map<string, Deferred.Deferred<void>>();
  const steerInjection = (steerId: string) => {
    const existing = steerInjections.get(steerId);
    if (existing !== undefined) return existing;
    const created = Deferred.makeUnsafe<void>();
    steerInjections.set(steerId, created);
    return created;
  };
  const pendingStopCloseTurnCell: { value: ActiveAcpTurn | null } = { value: null };
  const followsAgentWorkStateCell = { value: false };
  const postSettleContinuationEnabledCell = { value: false };
  const defersFinalizeForBackgroundWorkCell = { value: false };
  const agentWorkCell: { value: Extract<
    EffectAcpSchema.SessionUpdate,
    { sessionUpdate: "state_update" }
  > | null } = { value: null };
  // The root's last reportForegroundWork state; undefined until the agent reports one.
  const rootForegroundWorkCell: { value: "running" | "idle" | undefined } = { value: undefined };
  const agentRequests = new Set<object>();
  const nativeChildren = new Map<string, AcpNativeChildSession>();
  const extractSubagentUpdate = (tool: AcpToolCallState) =>
    flavor.extractSubagentSessionEvent !== undefined && !followsAgentWorkStateCell.value
      ? undefined
      : flavor.extractSubagentUpdate?.(tool);
  const turnAttachedCell = { value: yield* Deferred.make<boolean>() };
  const activeSessionId = yield* Ref.make<string | null>(null);
  // Reported through hasPendingBackgroundWorkForThread so the run keeps ingesting their replies.
  const trailingTranscriptDrains = new Set<ActiveAcpSubagent>();
  const unreadToolCalls = makeAcpUnreadToolCalls();
  // session/load replays history before activeSessionId names the loaded session.
  const loadingSessionId = yield* Ref.make<string | null>(null);
  const contextUsageBySessionId = yield* Ref.make(
    new Map<string, ThreadTokenUsageSnapshot>(),
  );
  const nativeMetadataBySessionId = yield* Ref.make(
    new Map<string, ProviderThreadNativeMetadata>(),
  );
  const providerThreadByNativeSessionId = yield* Ref.make(
    new Map<string, ProviderThread>(),
  );
  const plansBySessionId = new Map<string, ActiveAcpTurn["plans"]>();
  const initialSessionActivationFailure = yield* Ref.make<{
    readonly sessionId: string;
    readonly error: EffectAcpErrors.AcpError;
  } | null>(null);
  const activeSessionSetup =
    yield* Ref.make<AcpSessionRuntime.AcpSessionRuntimeStartResult | null>(null);
  const lastPublishedCatalogKey = yield* Ref.make<{
    readonly epoch: number;
    readonly key: string | null;
  }>({ epoch: 0, key: null });
  const sessionConfigurationPublishPermit = yield* Semaphore.make(1);
  const activeSelection = yield* Ref.make<ModelSelection | null>(null);
  const activeInteractionMode = yield* Ref.make<ProviderInteractionMode | null>(null);
  // Mode values configureSession left the agent in; a later difference is the agent's own change.
  const configuredModes = yield* Ref.make<ReadonlyMap<string, string>>(new Map());
  const configuredRuntimeMode = yield* Ref.make<
    ProviderAdapter.ProviderAdapterRuntimePolicy["runtimeMode"] | null
  >(null);
  const promptRuntimeInstructions = yield* Ref.make(new Map<string, string>());
  // Unique markers keep delayed prompt completions from clearing later compactions.
  const compactionMarkers = yield* Ref.make(new Map<string, symbol>());
  // ACP may patch a completed compaction again; each compaction id marks its session once.
  const completedCompactionIds = yield* Ref.make(new Set<string>());
  const advertisedCommandNames = yield* SubscriptionRef.make(
    new Map<string, ReadonlySet<string>>(),
  );
  const runtimeRestartRequired = yield* Ref.make(false);
  const runtimeTeardownState = yield* Ref.make<AcpRuntimeTeardownState>({ _tag: "Idle" });
  const runtimeCallbackGeneration = yield* Ref.make(0);
  const runtimeCallbackGenerationCounter = yield* Ref.make(0);
  const runtimeCallbackPermit = yield* Semaphore.make(1);
  const runtimeTransitionPermit = yield* Semaphore.make(1);
  const nativeResponseAcknowledgements = yield* Ref.make(
    new Map<
      string,
      {
        readonly acknowledgement: Deferred.Deferred<void, EffectAcpErrors.AcpError>;
        readonly generation: number;
      }
    >(),
  );
  const pendingRuntimeRequests = yield* Ref.make(new Map<string, PendingRuntimeRequest>());
  const nextElicitationOrdinal = yield* Ref.make(0);
  const snapshot = yield* Ref.make(emptySnapshotState());
  const lastTurnRoute = yield* Ref.make<{
    readonly threadId: ThreadId;
    readonly providerThreadId: ProviderThreadId;
  } | null>(null);
  const wakeBuffer = yield* Ref.make<Array<EffectAcpSchema.SessionNotification>>([]);
  const noWakeReports = {
    reports: new Map<string, BackgroundWorkReport>(),
    offered: new Set<string>(),
  };
  const wakeReports = yield* Ref.make<{
    readonly reports: ReadonlyMap<string, BackgroundWorkReport>;
    readonly offered: ReadonlySet<string>;
  }>(noWakeReports);
  const continuationRequested = yield* Ref.make(false);
  const continuationGeneration = yield* Ref.make(0);
  const continuationPermit = yield* Semaphore.make(1);
  const continuationClosed = yield* Ref.make(false);
  // Quarantine stopped-run events so they cannot wake or attach to later runs.
  const stoppedRunQuarantine = yield* Ref.make(false);
  // Native subagents can outlive interrupts; carry lineage forward to finish their original turn items.
  const carryoverSubagents = yield* Ref.make<AcpCarryoverSubagents | null>(null);
  const handledBackgroundTaskIdsInActiveTurn = yield* Ref.make<ReadonlySet<string>>(
    new Set(),
  );
  const midTurnUnreportedCompletedTaskIds = yield* Ref.make<ReadonlySet<string>>(new Set());
  // Grok re-prompts on stale monitor notices; suppress output until a genuine terminal or app turn.
  const suppressPostSettleMonitorPrompt = yield* Ref.make(false);
  const runningBackgroundTaskIds = yield* Ref.make<ReadonlySet<string>>(new Set());
  // Background command task id → the completed turn that owns its row. Ended commands stay,
  // bounded, so a later authoritative terminal still corrects the row on its run.
  const detachedBackgroundCommands = yield* Ref.make<ReadonlyMap<string, ActiveAcpTurn>>(
    new Map(),
  );
  const endedDetachedBackgroundCommandLimit = 16;
  // Tombstones prevent mid-stream exit_code 0 and stale monitor events from resurrecting ended tasks.
  const endedBackgroundTaskIds = yield* Ref.make<ReadonlySet<string>>(new Set());
  const endedBackgroundTaskIdLimit = 128;
  const scheduleDeferredFinalizeCell: { value: (context: ActiveAcpTurn) => Effect.Effect<void> } = { value: () =>
    Effect.void };
  const refreshModelSwitchCapabilityCell: { value: Effect.Effect<void> } = { value: Effect.void };
  const reportStartupPhaseCell: { value: (phase: string | undefined) => Effect.Effect<void> } = { value: () =>
    Effect.void };
  // openSession configures the session itself; a late setup that lands
  // first waits here and is adopted once that configuration is in place.
  const lateSessionSetup: {
    openSessionConfigured: boolean;
    pending: Effect.Effect<void> | null;
  } = { openSessionConfigured: false, pending: null };

  const nativeLogging = options.nativeLogging?.(input.threadId);
  const promptInactivityTimeoutMillis =
    flavor.promptInactivityTimeout === undefined
      ? undefined
      : Duration.toMillis(flavor.promptInactivityTimeout);
  // Each runtime owns its unanswered agent requests, so a dead process's leftovers
  // and late callbacks never reach its replacement.
  const openAgentRequestsCell = { value: new Set<string>() };
  const runtimeScopeCell: { value: Scope.Closeable | undefined } = { value: undefined };
  const runtimeCell: { value: AcpSessionRuntime.AcpSessionRuntime["Service"] } = { value: undefined as unknown as AcpSessionRuntime.AcpSessionRuntime["Service"] };
  yield* Effect.addFinalizer(() =>
    runtimeScopeCell.value === undefined
      ? Effect.void
      : Scope.close(runtimeScopeCell.value, Exit.void).pipe(Effect.ignore),
  );

  const textEmissionPermit = yield* Semaphore.make(1);

  // let breaks circular inference from monitor hydration re-entry.
  const emitToolCell: { value: (
    context: ActiveAcpTurn,
    incoming: AcpToolCallState,
    projectedStatus?: ProjectedToolStatus,
    rawPayload?: unknown,
  ) => Effect.Effect<void> } = { value: () => Effect.void };

  const applyFinalizedActiveTurnSubagentTerminalCell: { value: (
    context: ActiveAcpTurn,
    notification: EffectAcpSchema.SessionNotification,
  ) => Effect.Effect<boolean> } = { value: () => Effect.succeed(false) };
  return {
    clientPolicyGrants,
    latestRuntimePolicyCell,
    events,
    activeTurn,
    steerInjections,
    steerInjection,
    pendingStopCloseTurnCell,
    followsAgentWorkStateCell,
    postSettleContinuationEnabledCell,
    defersFinalizeForBackgroundWorkCell,
    agentWorkCell,
    rootForegroundWorkCell,
    agentRequests,
    nativeChildren,
    extractSubagentUpdate,
    turnAttachedCell,
    activeSessionId,
    trailingTranscriptDrains,
    unreadToolCalls,
    loadingSessionId,
    contextUsageBySessionId,
    nativeMetadataBySessionId,
    providerThreadByNativeSessionId,
    plansBySessionId,
    initialSessionActivationFailure,
    activeSessionSetup,
    lastPublishedCatalogKey,
    sessionConfigurationPublishPermit,
    activeSelection,
    activeInteractionMode,
    configuredModes,
    configuredRuntimeMode,
    promptRuntimeInstructions,
    compactionMarkers,
    completedCompactionIds,
    advertisedCommandNames,
    runtimeRestartRequired,
    runtimeTeardownState,
    runtimeCallbackGeneration,
    runtimeCallbackGenerationCounter,
    runtimeCallbackPermit,
    runtimeTransitionPermit,
    nativeResponseAcknowledgements,
    pendingRuntimeRequests,
    nextElicitationOrdinal,
    snapshot,
    lastTurnRoute,
    wakeBuffer,
    noWakeReports,
    wakeReports,
    continuationRequested,
    continuationGeneration,
    continuationPermit,
    continuationClosed,
    stoppedRunQuarantine,
    carryoverSubagents,
    handledBackgroundTaskIdsInActiveTurn,
    midTurnUnreportedCompletedTaskIds,
    suppressPostSettleMonitorPrompt,
    runningBackgroundTaskIds,
    detachedBackgroundCommands,
    endedDetachedBackgroundCommandLimit,
    endedBackgroundTaskIds,
    endedBackgroundTaskIdLimit,
    scheduleDeferredFinalizeCell,
    refreshModelSwitchCapabilityCell,
    reportStartupPhaseCell,
    lateSessionSetup,
    nativeLogging,
    promptInactivityTimeoutMillis,
    openAgentRequestsCell,
    runtimeScopeCell,
    runtimeCell,
    textEmissionPermit,
    emitToolCell,
    applyFinalizedActiveTurnSubagentTerminalCell,
  };
});

export type AcpSessionState = Effect.Success<ReturnType<typeof makeAcpSessionState>>;
