import * as Effect from "effect/Effect";
import { CommandId, type ThreadId, type TurnItem } from "@mp-lb/simplcode-contracts";
import { OrchestratorDispatchError } from "../../commands/OrchestratorErrors.ts";
import { nextRunOrdinal } from "../runHelpers.ts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { QueuedRunCandidate, QueuedRunStartTarget } from "./queuedRunStartTypes.ts";

/**
 * Settling the queued run's ordinal and finding the records it starts from: its root node,
 * attempt, message, provider thread and checkpoint scope. Refuses a run missing any of them.
 */
export const makeResolveQueuedRunIdentity = (ctx: OrchestratorContext) => {
  const { ensureGoalCommandSupported, projectionStore } = ctx;
  const resolveQueuedRunIdentity = Effect.fnUntraced(function* (
    threadId: ThreadId,
    { projection, queuedRun, queuedMessage }: QueuedRunCandidate,
  ) {
    // Move queued ordinals after runs that started while they waited to preserve transcript and checkpoint order.
    // Started runs have prompts; cancelled queued messages do not.
    const newerRunIds = projection.runs
      .filter((run) => run.status !== "queued" && run.ordinal > queuedRun.ordinal)
      .map((run) => run.id);
    const startedAhead =
      newerRunIds.length > 0 &&
      (yield* projectionStore.getThreadRecords(threadId, ["turnItems"], {
        turnItemTypes: ["user_message", "notification"],
        turnItemRunIds: newerRunIds,
      })).turnItems.length > 0;
    const ordinal = startedAhead ? nextRunOrdinal(projection) : queuedRun.ordinal;
    const commandId = CommandId.make(`command:system:start-queued:${queuedRun.id}`);
    const rootNodeId = queuedRun.rootNodeId;
    const attemptId = queuedRun.activeAttemptId;
    const providerThreadId = queuedRun.providerThreadId;
    if (rootNodeId === null || attemptId === null || providerThreadId === null) {
      return yield* new OrchestratorDispatchError({
        commandId,
        commandType: "message.dispatch",
        cause: `Queued run ${queuedRun.id} is missing execution identity.`,
      });
    }

    const rootNode = projection.nodes.find((candidate) => candidate.id === rootNodeId);
    const attempt = projection.attempts.find((candidate) => candidate.id === attemptId);
    const legacyQueuedTurnItem = projection.turnItems.find(
      (
        candidate,
      ): candidate is Extract<TurnItem, { readonly type: "user_message" }> =>
        candidate.type === "user_message" &&
        candidate.runId === queuedRun.id &&
        candidate.messageId === queuedRun.userMessageId,
    );
    const storedProviderThread = projection.providerThreads.find(
      (candidate) => candidate.id === providerThreadId,
    );
    const storedCheckpointScope = projection.checkpointScopes.find(
      (scope) => scope.id === rootNode?.checkpointScopeId,
    );
    if (
      rootNode === undefined ||
      attempt === undefined ||
      queuedMessage === undefined ||
      storedProviderThread === undefined ||
      (rootNode.checkpointScopeId !== null && storedCheckpointScope === undefined)
    ) {
      return yield* new OrchestratorDispatchError({
        commandId,
        commandType: "message.dispatch",
        cause: `Queued run ${queuedRun.id} is missing projection state.`,
      });
    }
    // A scheduled delivery starts on the thread's current pick, so /goal must suit that provider.
    yield* ensureGoalCommandSupported(
      { commandId, type: "message.dispatch" },
      queuedMessage,
      queuedRun.providerInstanceId,
    );
    return {
      threadId,
      projection,
      queuedRun,
      queuedMessage,
      ordinal,
      commandId,
      rootNodeId,
      rootNode,
      attempt,
      legacyQueuedTurnItem,
      storedProviderThread,
      storedCheckpointScope,
    } satisfies Omit<QueuedRunStartTarget, "now">;
  });
  return { resolveQueuedRunIdentity };
};
