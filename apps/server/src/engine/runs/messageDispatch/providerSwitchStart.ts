import * as Effect from "effect/Effect";
import type {
  ModelSelection,
  ProviderSession,
  ProviderThread,
  Run,
  RunId,
  ThreadProjection,
} from "@mp-lb/simplcode-contracts";
import type * as DateTime from "effect/DateTime";
import { rootProviderThreadsForProvider } from "../../providerSessions/providerThreadSelection.ts";
import {
  OrchestratorDispatchError,
  OrchestratorProviderAdapterError,
} from "../../commands/OrchestratorErrors.ts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { ProviderSwitch } from "./immediateStart.ts";
import type { ProviderSwitchHandoff } from "./providerSwitchHandoff.ts";
import type { SwitchedRunEvents } from "./switchedRunEvents.ts";
import { buildSwitchedRunRecords } from "./switchedRunRecords.ts";
import type { DispatchPlan, DispatchRefs, MessageDispatchCommand } from "./types.ts";

/** Starts a run now on another provider instance, handing it the thread's context. */
export const makeProviderSwitchStart = (
  ctx: OrchestratorContext,
  providerSwitchHandoff: ProviderSwitchHandoff,
  switchedRunEvents: SwitchedRunEvents,
) => {
  const {
    checkpointService,
    idAllocator,
    mapDispatchError,
    providerAdapters,
    providerSessionIdFor,
    runtimePolicy,
  } = ctx;
  const { prepareProviderSwitchHandoff } = providerSwitchHandoff;
  const { emitSwitchedRun } = switchedRunEvents;

  /** The target provider's thread and session, its runtime policy and capabilities. */
  const resolveSwitchTarget = Effect.fnUntraced(function* (input: {
    readonly command: MessageDispatchCommand;
    readonly projection: ThreadProjection;
    readonly modelSelection: ModelSelection;
    readonly providerSwitch: ProviderSwitch;
    readonly runId: RunId;
    readonly ordinal: number;
    readonly now: DateTime.Utc;
  }) {
    const { command, projection, modelSelection, runId, ordinal, now } = input;
    const { from: activeProviderThread, canResumeAcrossInstances } = input.providerSwitch;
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
    const targetProviderThread = !canResumeAcrossInstances
      ? rootProviderThreadsForProvider(projection, modelSelection.instanceId)[0]
      : activeProviderThread;
    const providerSessionId =
      (canResumeAcrossInstances ? undefined : targetProviderThread?.providerSessionId) ??
      (yield* mapDispatchError(command)(
        providerSessionIdFor({
          adapter,
          providerInstanceId: modelSelection.instanceId,
          threadId: command.threadId,
        }),
      ));
    const existingProviderSession = projection.providerSessions.find(
      (candidate) => candidate.id === providerSessionId,
    );
    const resolvedRuntimePolicy = yield* runtimePolicy
      .resolve({ thread: projection.thread, modelSelection })
      .pipe(
        Effect.mapError(
          (cause) =>
            new OrchestratorDispatchError({
              commandId: command.commandId,
              commandType: command.type,
              cause,
            }),
        ),
      );

    const capabilities = yield* adapter.getCapabilities().pipe(
      Effect.mapError(
        (cause) =>
          new OrchestratorProviderAdapterError({
            commandId: command.commandId,
            providerInstanceId: modelSelection.instanceId,
            cause,
          }),
      ),
    );
    const ensuredProviderThread: ProviderThread =
      targetProviderThread === undefined
        ? {
            id: idAllocator.derive.providerThread({
              driver: adapter.driver,
              nativeThreadId: `pending:${runId}`,
            }),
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
            ...targetProviderThread,
            providerInstanceId: modelSelection.instanceId,
            providerSessionId,
            updatedAt: now,
          };
    return {
      targetProviderThread,
      existingProviderSession,
      resolvedRuntimePolicy,
      capabilities,
      ensuredProviderThread,
    };
  });

  const startWithProviderSwitch = Effect.fnUntraced(function* (input: {
    readonly refs: DispatchRefs;
    readonly projection: ThreadProjection;
    readonly plan: DispatchPlan;
    readonly modelSelection: ModelSelection;
    readonly providerSwitch: ProviderSwitch;
    readonly runId: RunId;
    readonly ordinal: number;
    readonly sessionsToDetach: ReadonlyArray<ProviderSession>;
    readonly continuedTaskId: Run["delegatedTaskId"];
    readonly now: DateTime.Utc;
  }) {
    const { refs, projection, plan, modelSelection, providerSwitch, runId, ordinal, now } = input;
    const { command } = refs;
    const target = yield* resolveSwitchTarget({
      command,
      projection,
      modelSelection,
      providerSwitch,
      runId,
      ordinal,
      now,
    });
    const handoff = yield* prepareProviderSwitchHandoff({
      command,
      projection,
      modelSelection,
      capabilities: target.capabilities,
      targetProviderThread: target.targetProviderThread,
      ensuredProviderThread: target.ensuredProviderThread,
      canResumeAcrossInstances: providerSwitch.canResumeAcrossInstances,
      runId,
      ordinal,
      now,
    });
    const { providerThread, providerSwitchHandoff } = handoff;

    const attemptId = idAllocator.derive.runAttempt({ runId, attemptOrdinal: 1 });
    const rootNodeId = idAllocator.derive.rootNode({ runId });
    const checkpointScope = yield* checkpointService
      .prepareRootRunScope({
        threadId: command.threadId,
        runId,
        rootNodeId,
        providerThreadId: providerThread.id,
        cwd:
          target.resolvedRuntimePolicy.cwd ??
          target.existingProviderSession?.cwd ??
          projection.thread.cwd ??
          process.cwd(),
        createdAt: now,
      })
      .pipe(
        Effect.mapError(
          (cause) =>
            new OrchestratorDispatchError({
              commandId: command.commandId,
              commandType: command.type,
              cause,
            }),
        ),
      );
    const records = buildSwitchedRunRecords({
      command,
      projection,
      plan,
      modelSelection,
      derive: idAllocator.derive,
      runId,
      ordinal,
      attemptId,
      rootNodeId,
      providerThread,
      checkpointScope,
      providerSwitchHandoff,
      providerSwitchCoveredRuns: handoff.providerSwitchCoveredRuns,
      continuedTaskId: input.continuedTaskId,
      now,
    });
    yield* emitSwitchedRun({
      refs,
      projection,
      records,
      modelSelection,
      providerThread,
      providerSwitchHandoff,
      checkpointScope,
      providerSwitch,
      sessionsToDetach: input.sessionsToDetach,
      now,
    });
  });

  return { startWithProviderSwitch };
};
