import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as McpSessionRegistry from "../../mcp/McpSessionRegistry.ts";
import * as ServerSettings from "../../serverSettings.ts";
import * as EventSink from "../storage/EventSink.ts";
import * as IdAllocator from "@mp-lb/simplkode-provider-core/server/IdAllocator";
import * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import * as ProviderEventIngestor from "./ProviderEventIngestor.ts";
import * as ThreadCommandExecutor from "../commands/ThreadCommandExecutor.ts";
import * as TurnItemPositionStore from "../storage/TurnItemPositionStore.ts";
import {
  CommandId,
  type ModelSelection,
  type NodeId,
  type AppThread,
  type CheckpointScope,
  type ContextHandoff,
  type ExecutionNode,
  type ProviderThread,
  type Run,
  type RunAttempt,
  type Subagent,
  type TurnItem,
  type ProviderSessionId,
  type ProviderThreadId,
  type RunAttemptId,
  type ThreadId,
} from "@mp-lb/simplkode-contracts";
import type { ProjectionStoreError } from "../storage/projections/ProjectionStore.ts";
import type { InheritedBackgroundTurnItemRoute } from "./providerEventRouting.ts";
import { makeRunExecutionContext } from "./runExecutionContext.ts";
import { makeFinalRunEvents } from "./finalRunEvents.ts";
import { makeEndWorkLostAfterRootRun } from "./RunExecutionService/endWorkLostAfterRootRun.ts";
import { failedTerminalEventBuilder } from "./RunExecutionService/failedTerminalEvent.ts";
import { makeFailRootRunAfterIngestion } from "./RunExecutionService/failRootRunAfterIngestion.ts";
import { makeFinalizeRootRun } from "./RunExecutionService/finalizeRootRun.ts";
import { makeFlushIdleAssistantText } from "./RunExecutionService/flushIdleAssistantText.ts";
import { makeForkProviderEventIngestion } from "./RunExecutionService/forkProviderEventIngestion.ts";
import { makeIngestDelivered } from "./RunExecutionService/ingestDelivered.ts";
import { makeIngestEvent } from "./RunExecutionService/ingestEvent.ts";
import { openRootRunState } from "./RunExecutionService/openRootRunState.ts";
import { makePrepareRootRun } from "./RunExecutionService/prepareRootRun.ts";
import { RunExecutionIngestError } from "./RunExecutionService/RunExecutionIngestError.ts";
import { RunExecutionStartError } from "./RunExecutionService/RunExecutionStartError.ts";
import { makeStartRootProviderTurn } from "./RunExecutionService/startRootProviderTurn.ts";
export {
  canRouteRelatedSubagent,
  makeProviderEventRoutingState,
  routeProviderEvent,
  selectInheritedBackgroundTurnItems,
  type InheritedBackgroundTurnItemRoute,
  type ProviderEventRouteIdentity,
} from "./providerEventRouting.ts";
export { cascadeTerminalizeRunOwnedSubagents } from "./runOwnedSubagents.ts";

export type UnsettledWork = {
  readonly subagents: ReadonlyArray<Subagent>;
  readonly nodes: ReadonlyArray<ExecutionNode>;
  readonly turnItems: ReadonlyArray<TurnItem>;
};

export const RunExecutionServiceError = Schema.Union([
  RunExecutionStartError,
  RunExecutionIngestError,
]);
export type RunExecutionServiceError = typeof RunExecutionServiceError.Type;

export interface RunExecutionServiceStartRootRunInput {
  readonly commandId: CommandId;
  readonly appThread: AppThread;
  readonly providerSessionId: ProviderSessionId;
  readonly session: ProviderAdapter.ProviderAdapterSessionRuntime;
  readonly run: Run;
  readonly rootNode: ExecutionNode;
  readonly checkpointScope: CheckpointScope;
  readonly providerThread: ProviderThread;
  readonly attempt: RunAttempt;
  readonly attemptId: RunAttemptId;
  readonly providerTurnOrdinal: number;
  readonly nativeThreadHasTurns?: boolean;
  readonly resume?: boolean;
  readonly loadInheritedBackgroundTurnItems?: () => Effect.Effect<
    ReadonlyArray<InheritedBackgroundTurnItemRoute>,
    unknown
  >;
  readonly relatedThreadIds?: ReadonlyArray<ThreadId>;
  readonly relatedProviderThreadIds?: ReadonlyArray<ProviderThreadId>;
  readonly shouldStartProviderTurn?: () => Effect.Effect<boolean, ProjectionStoreError>;
  readonly shouldFinalizeRun?: () => Effect.Effect<boolean, ProjectionStoreError>;
  readonly hasUnpairedRunInterruptRequest?: () => Effect.Effect<boolean, never>;
  readonly loadRunInterruptReason?: () => Effect.Effect<string | undefined, never>;
  /** Restores inline context handoffs if the provider drops this turn's prompt before persisting it. */
  readonly loadDroppedInlineHandoffs?: () => Effect.Effect<
    ReadonlyArray<ContextHandoff>,
    never
  >;
  /**
   * Stored rows of a thread's unsettled work. Work a dead runtime left is ended from these, since
   * Stop may have settled it after the snapshots this run holds.
   */
  readonly loadUnsettledWork?: (
    threadId: ThreadId,
    nodeIds: ReadonlyArray<NodeId>,
  ) => Effect.Effect<UnsettledWork, ProjectionStoreError>;
  readonly message: ProviderAdapter.ProviderAdapterTurnMessage;
  readonly modelSelection: ModelSelection;
  readonly runtimePolicy: ProviderAdapter.ProviderAdapterRuntimePolicy;
  /** The thread's earlier messages, for sessions that want them (`wantsConversationHistory`). */
  readonly conversation?: ReadonlyArray<ProviderAdapter.ProviderAdapterConversationMessage>;
}

interface RunExecutionServiceShape {
  readonly startRootRun: (
    input: RunExecutionServiceStartRootRunInput,
  ) => Effect.Effect<void, RunExecutionServiceError>;
}

export class RunExecutionService extends Context.Service<
  RunExecutionService,
  RunExecutionServiceShape
>()("simplkode/engine/RunExecutionService") {}

export const layer: Layer.Layer<
  RunExecutionService,
  never,
  | EventSink.EventSink
  | IdAllocator.IdAllocator
  | ProviderEventIngestor.ProviderEventIngestor
  | ServerSettings.ServerSettingsService
  | TurnItemPositionStore.TurnItemPositionStore
  | ThreadCommandExecutor.ThreadCommandExecutor
> = Layer.effect(
  RunExecutionService,
  Effect.gen(function* () {
    const runExecutionContext = yield* makeRunExecutionContext();
    const finalRunEvents = makeFinalRunEvents(runExecutionContext);
    const { idAllocator } = runExecutionContext;
    const { prepareRootRun } = makePrepareRootRun(runExecutionContext, finalRunEvents);
    const rootRunFinalization = makeFinalizeRootRun(finalRunEvents);
    const endWorkLost = makeEndWorkLostAfterRootRun(runExecutionContext);
    const ingestDelivered = makeIngestDelivered(runExecutionContext);
    const idleFlush = makeFlushIdleAssistantText(ingestDelivered);
    const ingestEvent = makeIngestEvent(runExecutionContext, {
      ...ingestDelivered,
      ...rootRunFinalization,
    });
    const ingestionFailure = makeFailRootRunAfterIngestion(
      runExecutionContext,
      finalRunEvents,
      endWorkLost,
    );
    const { forkProviderEventIngestion } = makeForkProviderEventIngestion(runExecutionContext, {
      ...ingestionFailure,
      ...rootRunFinalization,
      ...idleFlush,
      ...ingestEvent,
    });
    const { startRootProviderTurn } = makeStartRootProviderTurn(finalRunEvents);

    return RunExecutionService.of({
      startRootRun: Effect.fn("RunExecutionService.startRootRun")(function* (input) {
        const makeFailedTerminalEvent = failedTerminalEventBuilder(idAllocator, input);
        const responseStreamingMode = yield* prepareRootRun(input, makeFailedTerminalEvent);
        if (responseStreamingMode === null) {
          return;
        }
        const state = yield* openRootRunState(
          input,
          responseStreamingMode,
          makeFailedTerminalEvent,
        );
        const providerEventFiber = yield* forkProviderEventIngestion(input, state);

        // A provider turn is a sign that the session is still alive. Keep
        // its already-issued MCP credential valid even when the agent goes
        // a long time between tool calls.
        yield* McpSessionRegistry.touchActiveMcpThread(input.run.threadId).pipe(
          Effect.ignoreCause({
            log: true,
            message: "Failed to refresh MCP credential liveness.",
          }),
        );
        // A failed ownership read fails the start below.
        const shouldStart =
          input.shouldStartProviderTurn === undefined
            ? Exit.succeed(true)
            : yield* Effect.exit(input.shouldStartProviderTurn());
        if (Exit.isSuccess(shouldStart) && !shouldStart.value) {
          yield* Fiber.interrupt(providerEventFiber);
          return;
        }

        yield* startRootProviderTurn(input, state, shouldStart, providerEventFiber);
      }),
    } satisfies RunExecutionServiceShape);
  }),
);

/**
 * Clients send Stop without a reason; server callers acting for an agent
 * always set one, so a missing reason means a person stopped the run.
 */
export const USER_STOP_REASON = "Stopped by user";
