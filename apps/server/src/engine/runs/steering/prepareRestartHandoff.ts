import * as Effect from "effect/Effect";
import type { ContextHandoff, ProviderThread } from "@mp-lb/simplcode-contracts";
import { contextBoundaryOrdinal } from "../../providerSessions/contextBoundary.ts";
import { OrchestratorProviderAdapterError } from "../../commands/OrchestratorErrors.ts";
import { rootProviderThreadsForProvider } from "../../providerSessions/providerThreadSelection.ts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { SteerState } from "./steerIntoRunTypes.ts";

/**
 * A steering restart that moves the run to another provider thread: picks or creates the target
 * provider thread and prepares the context handoff it starts from.
 */
export const makePrepareRestartHandoff = (ctx: OrchestratorContext) => {
  const {
    commandPolicy,
    contextHandoffService,
    idAllocator,
    mapDispatchError,
    providerAdapters,
    providerSessionIdFor,
    readHandoffItems,
  } = ctx;
  const prepareRestartHandoff = Effect.fnUntraced(function* (
    { input, now, targetRun, providerThread }: SteerState,
    attemptOrdinal: number,
  ) {
    const targetAdapter = yield* providerAdapters.get(input.modelSelection.instanceId).pipe(
      Effect.mapError(
        (cause) =>
          new OrchestratorProviderAdapterError({
            commandId: input.command.commandId,
            providerInstanceId: input.modelSelection.instanceId,
            cause,
          }),
      ),
    );
    const targetCapabilities = yield* targetAdapter.getCapabilities().pipe(
      Effect.mapError(
        (cause) =>
          new OrchestratorProviderAdapterError({
            commandId: input.command.commandId,
            providerInstanceId: input.modelSelection.instanceId,
            cause,
          }),
      ),
    );
    yield* mapDispatchError(input.command)(
      commandPolicy.ensureContextHandoff({
        commandId: input.command.commandId,
        threadId: input.command.threadId,
        providerInstanceId: input.modelSelection.instanceId,
        capabilities: targetCapabilities,
        strategy: "full_thread_summary",
      }),
    );
    const existingTargetProviderThread = rootProviderThreadsForProvider(
      input.projection,
      input.modelSelection.instanceId,
    ).find((candidate) => candidate.id !== providerThread.id);
    const targetProviderSessionId =
      existingTargetProviderThread?.providerSessionId ??
      (yield* mapDispatchError(input.command)(
        providerSessionIdFor({
          adapter: targetAdapter,
          providerInstanceId: input.modelSelection.instanceId,
          threadId: input.command.threadId,
        }),
      ));
    const targetProviderThreadBase: ProviderThread =
      existingTargetProviderThread === undefined
        ? {
            id: idAllocator.derive.providerThread({
              driver: targetAdapter.driver,
              nativeThreadId: `pending:${targetRun.id}:attempt:${attemptOrdinal}`,
            }),
            driver: targetAdapter.driver,
            providerInstanceId: input.modelSelection.instanceId,
            providerSessionId: targetProviderSessionId,
            appThreadId: input.command.threadId,
            ownerNodeId: null,
            nativeThreadRef: null,
            nativeConversationHeadRef: null,
            status: "not_loaded",
            firstRunOrdinal: targetRun.ordinal,
            lastRunOrdinal: targetRun.ordinal,
            handoffIds: [],
            createdAt: now,
            updatedAt: now,
          }
        : {
            ...existingTargetProviderThread,
            providerSessionId: targetProviderSessionId,
            lastRunOrdinal: targetRun.ordinal,
            updatedAt: now,
          };
    const contextBoundary = contextBoundaryOrdinal(input.projection);
    const restartHandoff: ContextHandoff = yield* contextHandoffService
      .prepareProviderHandoff({
        threadId: input.command.threadId,
        targetRunId: targetRun.id,
        fromProviderThreadIds: [providerThread.id],
        toProviderThreadId: targetProviderThreadBase.id,
        fromProviderInstanceId: targetRun.providerInstanceId,
        toProviderInstanceId: input.modelSelection.instanceId,
        coveredRunOrdinals: { from: Math.max(1, contextBoundary), to: targetRun.ordinal },
        strategy: "full_thread_summary",
        items: yield* readHandoffItems(
          input.command.threadId,
          contextBoundary === 0
            ? undefined
            : input.projection.runs
                .filter((run) => run.ordinal >= contextBoundary)
                .map((run) => run.id),
        ),
        runs: input.projection.runs,
        createdAt: now,
      })
      .pipe(mapDispatchError(input.command));
    const restartProviderThread: ProviderThread = {
      ...targetProviderThreadBase,
      handoffIds: Array.from(
        new Set([...targetProviderThreadBase.handoffIds, restartHandoff.id]),
      ),
    };
    return { restartProviderThread, restartHandoff };
  });
  return { prepareRestartHandoff };
};

export type PrepareRestartHandoff = ReturnType<typeof makePrepareRestartHandoff>;
