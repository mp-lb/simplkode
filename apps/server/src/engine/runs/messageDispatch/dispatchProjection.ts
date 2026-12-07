import * as Effect from "effect/Effect";
import type * as Ref from "effect/Ref";
import type { DomainEvent, ThreadProjection } from "@mp-lb/simplkode-contracts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { MessageDispatchCommand } from "./types.ts";

/** Reads the thread a message is dispatched to. */
export const makeDispatchProjection = (ctx: OrchestratorContext) => {
  const { getProjectionWithPendingEvents } = ctx;

  const loadDispatchProjection = Effect.fnUntraced(function* (
    command: MessageDispatchCommand,
    events: Ref.Ref<Array<DomainEvent>>,
  ) {
    // A compacted thread reads every run, but attempts, nodes, messages, provider turns and prompts
    // only for its recent runs and the runs this command names. An idle compaction reads in full:
    // its busy check below looks for a delegated result's message under any old run.
    return yield* getProjectionWithPendingEvents(
      command.threadId,
      events,
      command.idleCompaction === undefined
        ? {
            keepRunIds: [
              command.manualContinuationOfRunId,
              command.restartContinuationOfRunId,
              command.usageLimitContinuationOfRunId,
              command.steerFollowUpOfRunId,
              ...(command.dispatchMode.type === "steer_active" ||
              command.dispatchMode.type === "restart_active"
                ? [command.dispatchMode.targetRunId]
                : []),
            ].flatMap((runId) => (runId === undefined ? [] : [runId])),
            keepMessageId: command.messageId,
          }
        : undefined,
    );
  });

  const reloadForProviderSwitch = Effect.fnUntraced(function* (
    command: MessageDispatchCommand,
    events: Ref.Ref<Array<DomainEvent>>,
    projection: ThreadProjection,
  ) {
    const activeProviderInstanceId = projection.providerThreads.find(
      (candidate) => candidate.id === projection.thread.activeProviderThreadId,
    )?.providerInstanceId;
    // Another provider is handed what ran since it last saw the thread, which can be older than
    // the compaction, so a provider switch reads the whole history.
    if (
      activeProviderInstanceId !== undefined &&
      activeProviderInstanceId !==
        (command.modelSelection ?? projection.thread.modelSelection).instanceId
    ) {
      return yield* getProjectionWithPendingEvents(command.threadId, events);
    }
    return projection;
  });

  return { loadDispatchProjection, reloadForProviderSwitch };
};
