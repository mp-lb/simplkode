import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import {
  CommandId,
  type OrchestrationV2CheckpointScope,
  type OrchestrationV2ContextHandoff,
  type OrchestrationV2ExecutionNode,
  type OrchestrationV2ProviderThread,
  type OrchestrationV2ProviderTurn,
  type OrchestrationV2Run,
  type OrchestrationV2RunAttempt,
  type OrchestrationV2TurnItem,
  type RunAttemptId,
} from "@mp-lb/simplcode-contracts";
import {
  PROVIDER_STOP_REASON_SIGNAL,
} from "@mp-lb/simplcode-provider-core/server/subagentProjection";
import type { ProjectionStoreV2Error } from "../storage/projections/ProjectionStore.ts";
import { makeProviderFailureTurnItem } from "@mp-lb/simplcode-provider-core/server/failure";
import { makeInterruptResultTurnItem } from "./runInterruptResult.ts";
import {
  cascadeTerminalizeRunOwnedSubagents,
  childTurnsContinue,
  emptyOpenRunOwnedSubagentProjection,
  finalProviderThreadStatus,
  interruptLostToolCalls,
  isRunOwnedSubagentTerminalStatus,
  type OpenRunOwnedSubagentProjection,
  type ProviderTerminalEvent,
} from "./runOwnedSubagents.ts";
import type { RunExecutionContext } from "./runExecutionContext.ts";

/**
 * Writes the events that close a run: its root node, attempt, provider thread and leftover
 * work.
 */
export const makeFinalRunEvents = (ctx: RunExecutionContext) => {
  const { eventSink, idAllocator } = ctx;
  const writeFinalRunEvents = Effect.fn("RunExecutionService.writeFinalRunEvents")(
    function* (input: {
      readonly run: OrchestrationV2Run;
      readonly rootNode: OrchestrationV2ExecutionNode;
      readonly checkpointScope: OrchestrationV2CheckpointScope;
      readonly providerThread: OrchestrationV2ProviderThread;
      readonly attempt: OrchestrationV2RunAttempt;
      readonly shouldFinalizeRun?: () => Effect.Effect<boolean, ProjectionStoreV2Error>;
      readonly hasUnpairedRunInterruptRequest?: () => Effect.Effect<boolean, never>;
      readonly loadRunInterruptReason?: () => Effect.Effect<string | undefined, never>;
      readonly openRunOwnedSubagents?: OpenRunOwnedSubagentProjection;
      readonly openRunOwnedSubagentsTerminal?: ProviderTerminalEvent;
      // Root turn snapshot written with the run when T3 ends the run itself.
      readonly abandonedProviderTurn?: OrchestrationV2ProviderTurn;
      // Stored root tool calls still open when the provider runtime was lost; nothing else ends them.
      readonly lostToolCalls?: ReadonlyArray<OrchestrationV2TurnItem>;
      readonly restoredHandoffs?: ReadonlyArray<OrchestrationV2ContextHandoff>;
      readonly terminal: ProviderTerminalEvent;
      readonly completedAt?: DateTime.Utc;
      readonly failureItemPersisted: boolean;
      readonly writeIfRunCurrent?: {
        readonly activeAttemptId: RunAttemptId;
        readonly expectedStatus: OrchestrationV2Run["status"];
        readonly unlessInterruptRequested?: boolean;
      };
    }) {
      const completedAt = input.completedAt ?? (yield* DateTime.now);
      const finalizedAttempt: OrchestrationV2RunAttempt = {
        ...input.attempt,
        status: input.terminal.status,
        completedAt,
      };
      const allocateEventId = () => idAllocator.allocate.event({ threadId: input.run.threadId });
      const buildRestoredHandoffEvents = () =>
        input.terminal.promptDropped === true &&
        input.restoredHandoffs !== undefined &&
        input.restoredHandoffs.length > 0
          ? Effect.forEach(input.restoredHandoffs, (handoff) =>
              Effect.map(allocateEventId(), (id) => ({
                id,
                type: "context-handoff.updated" as const,
                threadId: input.run.threadId,
                runId: input.run.id,
                providerInstanceId: input.run.providerInstanceId,
                occurredAt: completedAt,
                payload: { ...handoff, updatedAt: completedAt },
              })),
            )
          : Effect.succeed([]);
      const shouldFinalizeRun =
        input.shouldFinalizeRun === undefined ? true : yield* input.shouldFinalizeRun();
      if (!shouldFinalizeRun) {
        const restoredHandoffEvents = yield* buildRestoredHandoffEvents();
        const unpairedInterruptEvents =
          input.terminal.status === "interrupted" &&
          (input.hasUnpairedRunInterruptRequest === undefined
            ? false
            : yield* input.hasUnpairedRunInterruptRequest())
            ? [
                {
                  id: yield* allocateEventId(),
                  type: "turn-item.updated" as const,
                  threadId: input.run.threadId,
                  runId: input.run.id,
                  nodeId: input.rootNode.id,
                  providerInstanceId: input.run.providerInstanceId,
                  occurredAt: completedAt,
                  payload: makeInterruptResultTurnItem({
                    idAllocator,
                    run: input.run,
                    rootNode: input.rootNode,
                    providerThread: input.providerThread,
                    reason:
                      input.loadRunInterruptReason === undefined
                        ? undefined
                        : yield* input.loadRunInterruptReason(),
                    completedAt,
                  }),
                },
              ]
            : [];
        const earlyEvents = [...unpairedInterruptEvents, ...restoredHandoffEvents];
        if (earlyEvents.length > 0) {
          yield* eventSink.writeWithEffects({
            effects: [],
            events: earlyEvents,
          });
        }
        return false;
      }
      const reason =
        input.terminal.status === "interrupted"
          ? ((input.loadRunInterruptReason === undefined
              ? undefined
              : yield* input.loadRunInterruptReason()) ?? input.terminal.reason)
          : undefined;
      const open = input.openRunOwnedSubagents ?? emptyOpenRunOwnedSubagentProjection();
      const hasOpenSubagentProjection =
        open.subagents.size > 0 ||
        open.turnItems.size > 0 ||
        open.childTurnItems.size > 0 ||
        open.nodes.size > 0;
      const subagentTerminal = input.openRunOwnedSubagentsTerminal ?? input.terminal;
      const cascadedSubagentEvents =
        isRunOwnedSubagentTerminalStatus(subagentTerminal.status) &&
        !childTurnsContinue(subagentTerminal) &&
        hasOpenSubagentProjection
          ? yield* cascadeTerminalizeRunOwnedSubagents({
              run: input.run,
              open,
              status: subagentTerminal.status,
              completedAt,
              allocateEventId,
            })
          : [];
      // The run settles now; turn-end checkpoint capture follows on this thread's effect lane.
      const persistedStatus = input.terminal.status;
      // Omit delegatedCompletion; the startup snapshot must not overwrite newer acknowledgements, successors, or Stop barriers.
      const { delegatedCompletion: _delegatedCompletion, ...runWithoutDelegatedCompletion } =
        input.run;
      const finalizedRun: OrchestrationV2Run = {
        ...runWithoutDelegatedCompletion,
        status: persistedStatus,
        completedAt,
      };
      const finalizedRootNode: OrchestrationV2ExecutionNode = {
        ...input.rootNode,
        status: persistedStatus,
        completedAt,
        checkpointScopeId: input.checkpointScope.id,
      };
      const finalizedProviderThread: OrchestrationV2ProviderThread = {
        ...input.providerThread,
        status: finalProviderThreadStatus(input.terminal.threadDisposition),
        updatedAt: completedAt,
      };
      const restoredHandoffEvents = yield* buildRestoredHandoffEvents();
      const runEventId = yield* allocateEventId();
      const nodeEventId = yield* allocateEventId();
      const providerThreadEventId = yield* allocateEventId();
      const checkpointCaptureCommandId = CommandId.make(
        `command:effect:checkpoint.capture:${input.run.id}`,
      );
      // Stopped runs capture rollback points for the next message; enqueue before later starts on this effect lane.
      const finalization = {
        effects:
          input.terminal.status === "completed" ||
          input.terminal.status === "interrupted" ||
          input.terminal.status === "cancelled"
            ? [
                {
                  id: `effect:checkpoint.capture:${input.run.id}`,
                  commandId: checkpointCaptureCommandId,
                  threadId: input.run.threadId,
                  request: {
                    type: "checkpoint.capture" as const,
                    runId: input.run.id,
                    scopeId: input.checkpointScope.id,
                  },
                },
              ]
            : [],
        events: [
          ...cascadedSubagentEvents,
          ...(yield* interruptLostToolCalls({
            run: input.run,
            toolCalls: input.lostToolCalls ?? [],
            completedAt,
            allocateEventId,
          })),
          ...(input.abandonedProviderTurn === undefined
            ? []
            : [
                {
                  id: yield* allocateEventId(),
                  type: "provider-turn.updated" as const,
                  threadId: input.run.threadId,
                  runId: input.run.id,
                  nodeId: input.rootNode.id,
                  providerInstanceId: input.run.providerInstanceId,
                  occurredAt: completedAt,
                  payload: input.abandonedProviderTurn,
                },
              ]),
          {
            id: yield* allocateEventId(),
            type: "run-attempt.updated" as const,
            threadId: input.run.threadId,
            runId: input.run.id,
            nodeId: input.rootNode.id,
            providerInstanceId: input.run.providerInstanceId,
            occurredAt: completedAt,
            payload: finalizedAttempt,
          },
          ...(input.terminal.status === "interrupted"
            ? [
                {
                  id: yield* allocateEventId(),
                  type: "turn-item.updated" as const,
                  threadId: input.run.threadId,
                  runId: input.run.id,
                  nodeId: input.rootNode.id,
                  providerInstanceId: input.run.providerInstanceId,
                  occurredAt: completedAt,
                  payload: makeInterruptResultTurnItem({
                    idAllocator,
                    run: input.run,
                    rootNode: input.rootNode,
                    providerThread: input.providerThread,
                    reason,
                    completedAt,
                  }),
                },
              ]
            : []),
          // Codex reports a hook that stops the turn as completed; keep its reason visible.
          ...(input.terminal.status === "completed" && input.terminal.reason !== undefined
            ? [
                {
                  id: yield* allocateEventId(),
                  type: "turn-item.updated" as const,
                  threadId: input.run.threadId,
                  runId: input.run.id,
                  nodeId: input.rootNode.id,
                  providerInstanceId: input.run.providerInstanceId,
                  occurredAt: completedAt,
                  payload: {
                    id: idAllocator.derive.runSignalTurnItem({
                      runId: input.run.id,
                      signal: PROVIDER_STOP_REASON_SIGNAL,
                    }),
                    threadId: input.run.threadId,
                    runId: input.run.id,
                    nodeId: input.rootNode.id,
                    providerThreadId: input.providerThread.id,
                    providerTurnId: input.rootNode.providerTurnId,
                    nativeItemRef: null,
                    parentItemId: null,
                    ordinal: input.run.ordinal * 100 + 98,
                    status: "completed" as const,
                    title: "Stopped by the provider",
                    startedAt: completedAt,
                    completedAt,
                    updatedAt: completedAt,
                    type: "system_notice" as const,
                    level: "warning" as const,
                    message: input.terminal.reason,
                  },
                },
              ]
            : []),
          ...(input.terminal.status === "failed" && !input.failureItemPersisted
            ? [
                {
                  id: yield* allocateEventId(),
                  type: "turn-item.updated" as const,
                  threadId: input.run.threadId,
                  runId: input.run.id,
                  nodeId: input.rootNode.id,
                  providerInstanceId: input.run.providerInstanceId,
                  occurredAt: completedAt,
                  payload: makeProviderFailureTurnItem({
                    ...(input.terminal.failureItemId === undefined
                      ? {}
                      : { id: input.terminal.failureItemId }),
                    driver: input.terminal.driver,
                    threadId: input.run.threadId,
                    runId: input.run.id,
                    nodeId: input.rootNode.id,
                    providerThreadId: input.terminal.providerThreadId,
                    providerTurnId: input.terminal.providerTurnId,
                    itemOrdinal: input.terminal.failureItemOrdinal,
                    failure: input.terminal.failure,
                    occurredAt: completedAt,
                  }),
                },
              ]
            : []),
          {
            id: runEventId,
            type: "run.updated",
            threadId: input.run.threadId,
            runId: input.run.id,
            nodeId: input.rootNode.id,
            providerInstanceId: input.run.providerInstanceId,
            occurredAt: completedAt,
            payload: finalizedRun,
          },
          {
            id: nodeEventId,
            type: "node.updated",
            threadId: input.run.threadId,
            runId: input.run.id,
            nodeId: input.rootNode.id,
            providerInstanceId: input.run.providerInstanceId,
            occurredAt: completedAt,
            payload: finalizedRootNode,
          },
          {
            id: providerThreadEventId,
            type: "provider-thread.updated",
            threadId: input.run.threadId,
            providerInstanceId: input.run.providerInstanceId,
            occurredAt: completedAt,
            payload: finalizedProviderThread,
          },
          ...restoredHandoffEvents,
        ],
      } satisfies Parameters<typeof eventSink.writeWithEffects>[0];
      if (input.writeIfRunCurrent !== undefined) {
        const result = yield* eventSink.writeIfRunCurrent({
          threadId: input.run.threadId,
          runId: input.run.id,
          activeAttemptId: input.writeIfRunCurrent.activeAttemptId,
          expectedStatus: input.writeIfRunCurrent.expectedStatus,
          ...(input.writeIfRunCurrent.unlessInterruptRequested === true
            ? {
                unlessInterruptRequested: {
                  requestId: idAllocator.derive.runSignalTurnItem({
                    runId: input.run.id,
                    signal: "interrupt-request",
                  }),
                  resultId: idAllocator.derive.runSignalTurnItem({
                    runId: input.run.id,
                    signal: "interrupt-result",
                  }),
                },
              }
            : {}),
          events: finalization.events,
          effects: finalization.effects,
        });
        if (!result.committed) {
          if (restoredHandoffEvents.length > 0) {
            yield* eventSink.writeWithEffects({
              effects: [],
              events: restoredHandoffEvents,
            });
          }
          return false;
        }
      } else {
        yield* eventSink.writeWithEffects(finalization);
      }
      return true;
    },
  );
  return { writeFinalRunEvents };
};

export type FinalRunEvents = ReturnType<typeof makeFinalRunEvents>;
