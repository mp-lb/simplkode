import * as Effect from "effect/Effect";
import type {
  ModelSelection,
  NodeId,
  ProviderSession,
  ProviderThread,
  ProviderThreadId,
  Run,
  RunId,
  ThreadProjection,
} from "@mp-lb/simplcode-contracts";
import type * as DateTime from "effect/DateTime";
import { OrchestratorProviderAdapterError } from "../../commands/OrchestratorErrors.ts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import { buildStartedRunRecords } from "./startedRunRecords.ts";
import type { StartedRunEvents } from "./startedRunEvents.ts";
import type { DispatchPlan, DispatchRefs, MessageDispatchCommand } from "./types.ts";

/** Starts a run now on the thread's own provider, or on a fresh context. */
export const makeCurrentProviderStart = (
  ctx: OrchestratorContext,
  startedRunEvents: StartedRunEvents,
) => {
  const {
    checkpointService,
    idAllocator,
    mapDispatchError,
    nextTurnItemOrdinal,
    providerAdapters,
    providerSessionIdFor,
    runtimePolicy,
  } = ctx;
  const { emitStartedRun } = startedRunEvents;

  /** The provider thread the run continues, or a new one, on the session it runs in. */
  const resolveProviderThread = Effect.fnUntraced(function* (input: {
    readonly command: MessageDispatchCommand;
    readonly modelSelection: ModelSelection;
    readonly reusableProviderThread: ProviderThread | undefined;
    readonly runId: RunId;
    readonly ordinal: number;
    readonly now: DateTime.Utc;
  }) {
    const { command, modelSelection, reusableProviderThread, runId, ordinal, now } = input;
    const adapter = yield* providerAdapters.get(modelSelection.instanceId).pipe(
      Effect.mapError(
        (cause) =>
          new OrchestratorProviderAdapterError({
            commandId: command.commandId,
            providerInstanceId: modelSelection.instanceId,
            cause,
          }),
      ),
    );
    const providerSessionId =
      reusableProviderThread?.providerSessionId ??
      (yield* mapDispatchError(command)(
        providerSessionIdFor({
          adapter,
          providerInstanceId: modelSelection.instanceId,
          threadId: command.threadId,
        }),
      ));
    const providerThreadId =
      reusableProviderThread?.id ??
      idAllocator.derive.providerThread({
        driver: adapter.driver,
        nativeThreadId: `pending:${runId}`,
      });
    const providerThread: ProviderThread =
      reusableProviderThread === undefined
        ? {
            id: providerThreadId,
            driver: adapter.driver,
            providerInstanceId: modelSelection.instanceId,
            providerSessionId,
            appThreadId: command.threadId,
            ownerNodeId: null,
            nativeThreadRef: null,
            nativeConversationHeadRef: null,
            status: "not_loaded",
            firstRunOrdinal: ordinal,
            lastRunOrdinal: ordinal,
            handoffIds: [],
            createdAt: now,
            updatedAt: now,
          }
        : {
            ...reusableProviderThread,
            providerSessionId,
            lastRunOrdinal: ordinal,
            handoffIds: reusableProviderThread.handoffIds,
            updatedAt: now,
          };
    return { driver: adapter.driver, providerSessionId, providerThreadId, providerThread };
  });

  const prepareCheckpointScope = (input: {
    readonly command: MessageDispatchCommand;
    readonly projection: ThreadProjection;
    readonly modelSelection: ModelSelection;
    readonly runId: RunId;
    readonly rootNodeId: NodeId;
    readonly providerThreadId: ProviderThreadId;
    readonly now: DateTime.Utc;
  }) => {
    const { command, projection, modelSelection, runId, rootNodeId, providerThreadId, now } =
      input;
    return runtimePolicy
      .resolve({
        thread: projection.thread,
        modelSelection,
      })
      .pipe(
        mapDispatchError(command),
        Effect.flatMap((resolvedRuntimePolicy) =>
          checkpointService.prepareRootRunScope({
            threadId: command.threadId,
            runId,
            rootNodeId,
            providerThreadId,
            cwd: resolvedRuntimePolicy.cwd ?? projection.thread.cwd ?? process.cwd(),
            createdAt: now,
          }),
        ),
        mapDispatchError(command),
      );
  };

  const startOnCurrentProvider = Effect.fnUntraced(function* (input: {
    readonly refs: DispatchRefs;
    readonly projection: ThreadProjection;
    readonly plan: DispatchPlan;
    readonly activeProviderThread: ProviderThread | undefined;
    readonly followsThreadSelection: boolean;
    readonly modelSelection: ModelSelection;
    readonly runId: RunId;
    readonly ordinal: number;
    readonly sessionsToDetach: ReadonlyArray<ProviderSession>;
    readonly continuedTaskId: Run["delegatedTaskId"];
    readonly now: DateTime.Utc;
  }) {
    const { refs, projection, plan, modelSelection, runId, ordinal, now } = input;
    const { command } = refs;
    const target = yield* resolveProviderThread({
      command,
      modelSelection,
      reusableProviderThread: plan.freshContext ? undefined : input.activeProviderThread,
      runId,
      ordinal,
      now,
    });
    const { providerThreadId } = target;
    const attemptId = idAllocator.derive.runAttempt({ runId, attemptOrdinal: 1 });
    const rootNodeId = idAllocator.derive.rootNode({ runId });
    const checkpointScope = yield* prepareCheckpointScope({
      command,
      projection,
      modelSelection,
      runId,
      rootNodeId,
      providerThreadId,
      now,
    });
    const records = buildStartedRunRecords({
      command,
      projection,
      plan,
      followsThreadSelection: input.followsThreadSelection,
      modelSelection,
      runId,
      ordinal,
      attemptId,
      rootNodeId,
      providerThreadId,
      checkpointScope,
      derive: idAllocator.derive,
      turnItemOrdinal: yield* nextTurnItemOrdinal(projection),
      continuedTaskId: input.continuedTaskId,
      now,
    });
    yield* emitStartedRun({
      refs,
      projection,
      records,
      modelSelection,
      driver: target.driver,
      providerThread: target.providerThread,
      providerSessionId: target.providerSessionId,
      checkpointScope,
      sessionsToDetach: input.sessionsToDetach,
      now,
    });
  });

  return { startOnCurrentProvider };
};
