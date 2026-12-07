import * as Effect from "effect/Effect";
import type { DomainEvent } from "@mp-lb/simplkode-contracts";
import type { TurnStartContext } from "../turnStartContext.ts";
import { buildRunningRecords } from "./buildRunningRecords.ts";
import type { LoadedProviderThread } from "./loadedProviderThread.ts";
import type { TurnContext } from "./resolveTurnContext.ts";
import type { TurnStart } from "./turnStartState.ts";

/**
 * Commits the run's move to running, with its provider session and thread. Returns the running
 * records, or undefined when the run moved on first.
 */
export const makeWriteRunningTransition = (ctx: TurnStartContext) => {
  const { eventSink, idAllocator } = ctx;
  return Effect.fnUntraced(function* (
    turnStart: TurnStart,
    loaded: LoadedProviderThread,
    context: TurnContext,
  ) {
    const { projection, run, rootNode, attempt, providerSessionId, session } = turnStart;
    const { recoveryTurnItem } = loaded;
    const { now } = context;
    const running = buildRunningRecords(
      turnStart,
      loaded.providerThread,
      context.handoffContext,
      now,
    );
    const { runningProviderThread, runningRun, runningAttempt, runningRootNode } = running;
    const events: Array<DomainEvent> = [
      {
        id: yield* idAllocator.allocate.event({
          threadId: projection.thread.id,
          providerSessionId,
        }),
        type: "provider-session.updated",
        threadId: projection.thread.id,
        driver: session.driver,
        providerInstanceId: run.providerInstanceId,
        occurredAt: now,
        payload: session.providerSession,
      },
      {
        id: yield* idAllocator.allocate.event({ threadId: projection.thread.id }),
        type: "provider-thread.updated",
        threadId: projection.thread.id,
        driver: session.driver,
        providerInstanceId: run.providerInstanceId,
        occurredAt: now,
        payload: runningProviderThread,
      },
      // Shown only once the replacement session commits with the running transition.
      ...(recoveryTurnItem === undefined
        ? []
        : [
            {
              id: yield* idAllocator.allocate.event({ threadId: projection.thread.id }),
              type: "turn-item.updated" as const,
              threadId: projection.thread.id,
              runId: run.id,
              providerInstanceId: run.providerInstanceId,
              occurredAt: now,
              payload: recoveryTurnItem,
            },
          ]),
      {
        id: yield* idAllocator.allocate.event({ threadId: projection.thread.id }),
        type: "run.updated",
        threadId: projection.thread.id,
        runId: run.id,
        nodeId: rootNode.id,
        providerInstanceId: run.providerInstanceId,
        occurredAt: now,
        payload: runningRun,
      },
      {
        id: yield* idAllocator.allocate.event({ threadId: projection.thread.id }),
        type: "run-attempt.updated",
        threadId: projection.thread.id,
        runId: run.id,
        nodeId: rootNode.id,
        providerInstanceId: run.providerInstanceId,
        occurredAt: now,
        payload: runningAttempt,
      },
      {
        id: yield* idAllocator.allocate.event({ threadId: projection.thread.id }),
        type: "node.updated",
        threadId: projection.thread.id,
        runId: run.id,
        nodeId: rootNode.id,
        providerInstanceId: run.providerInstanceId,
        occurredAt: now,
        payload: runningRootNode,
      },
    ];
    const runningWrite = yield* eventSink.writeIfRunCurrent({
      threadId: projection.thread.id,
      runId: run.id,
      activeAttemptId: attempt.id,
      expectedStatus: "starting",
      events,
    });
    if (!runningWrite.committed) {
      return undefined;
    }
    return running;
  });
};
