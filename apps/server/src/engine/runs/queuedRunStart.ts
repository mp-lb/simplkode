import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import {
  CommandId,
  type MessageId,
  type DomainEvent,
  type ThreadProjection,
  type RunId,
  type ThreadId,
} from "@mp-lb/simplkode-contracts";
import { makeProviderFailure } from "@mp-lb/simplkode-provider-core/server/failure";
import { OrchestratorProjectionError } from "../commands/OrchestratorErrors.ts";
import { nextQueuedRun } from "./queueHelpers.ts";
import type { OrchestratorContext } from "../commands/orchestratorContext.ts";
import { makeBuildQueuedTurnItems } from "./queuedRunStart/buildQueuedTurnItems.ts";
import { buildStartingRun } from "./queuedRunStart/buildStartingRun.ts";
import { executionIdentityEvents } from "./queuedRunStart/executionIdentityEvents.ts";
import { makeHoldQueueAfterProviderFailure } from "./queuedRunStart/holdQueueAfterProviderFailure.ts";
import { makePlanQueuedProviderThread } from "./queuedRunStart/planQueuedProviderThread.ts";
import { makePrepareQueuedExecution } from "./queuedRunStart/prepareQueuedExecution.ts";
import { makePrepareQueuedHandoff } from "./queuedRunStart/prepareQueuedHandoff.ts";
import type { QueuedRunStartTarget } from "./queuedRunStart/queuedRunStartTypes.ts";
import { makeReleaseSwitchedSessions } from "./queuedRunStart/releaseSwitchedSessions.ts";
import { makeResolveQueuedRunIdentity } from "./queuedRunStart/resolveQueuedRunIdentity.ts";
import { makeSelectQueuedRun } from "./queuedRunStart/selectQueuedRun.ts";
import { makeWriteQueuedRunStart } from "./queuedRunStart/writeQueuedRunStart.ts";

/** Starting the next queued run on a thread once it's idle. */
export const makeQueuedRunStart = (ctx: OrchestratorContext) => {
  const {
    emitQueuedRunCancellation,
    idAllocator,
    nextTurnItemOrdinal,
    projectionStore,
    writeSystemEvents,
  } = ctx;
  const failQueuedRunStart = Effect.fn("Orchestrator.failQueuedRunStart")(function* (
    threadId: ThreadId,
    cause: unknown,
    queuedRunId?: RunId,
  ) {
    const projection = yield* projectionStore.getThreadRecords(
      threadId,
      ["runs", "nodes", "attempts", "providerThreads", "turnItems", "messages"],
      { turnItemTypes: ["user_message"], messageRoles: ["user"] },
    );
    const queuedRun =
      queuedRunId === undefined
        ? nextQueuedRun(projection)
        : projection.runs.find((run) => run.id === queuedRunId && run.status === "queued");
    if (queuedRun === undefined) return;
    // A steer that fell back to the queue keeps its user item, hidden while the
    // run is queued. Republish it before the failure so clients whose bounded
    // snapshot omitted it can show the prompt beside the error.
    const retainedUserItems = projection.turnItems.filter(
      (item) => item.type === "user_message" && item.runId === queuedRun.id,
    );
    const now = yield* DateTime.now;
    const rootNode = projection.nodes.find((node) => node.id === queuedRun.rootNodeId);
    const attempt = projection.attempts.find((entry) => entry.id === queuedRun.activeAttemptId);
    const providerThread = projection.providerThreads.find(
      (entry) => entry.id === queuedRun.providerThreadId,
    );
    const handoffUnsupported =
      typeof cause === "object" &&
      cause !== null &&
      "_tag" in cause &&
      cause._tag === "CommandPolicyCapabilityUnsupportedError";
    const failureCause =
      typeof cause === "object" &&
      cause !== null &&
      "_tag" in cause &&
      cause._tag === "OrchestratorDispatchError" &&
      "cause" in cause
        ? cause.cause
        : cause;
    const failure = makeProviderFailure({
      cause: failureCause,
      code: handoffUnsupported ? "context_handoff_unsupported" : "queued_start_failed",
      class: handoffUnsupported ? "validation_error" : "unknown",
    });
    yield* writeSystemEvents([
      ...retainedUserItems.map((item) => ({
        type: "turn-item.updated" as const,
        threadId,
        runId: queuedRun.id,
        ...(rootNode === undefined ? {} : { nodeId: rootNode.id }),
        providerInstanceId: queuedRun.providerInstanceId,
        occurredAt: now,
        payload: { ...item, status: "failed" as const, completedAt: now, updatedAt: now },
      })),
      ...(attempt !== undefined && rootNode !== undefined
        ? [
            {
              type: "run-attempt.updated" as const,
              threadId,
              runId: queuedRun.id,
              nodeId: rootNode.id,
              providerInstanceId: queuedRun.providerInstanceId,
              occurredAt: now,
              payload: { ...attempt, status: "failed" as const, completedAt: now },
            },
          ]
        : []),
      ...(rootNode === undefined
        ? []
        : [
            {
              type: "node.updated" as const,
              threadId,
              runId: queuedRun.id,
              nodeId: rootNode.id,
              providerInstanceId: queuedRun.providerInstanceId,
              occurredAt: now,
              payload: { ...rootNode, status: "failed" as const, completedAt: now },
            },
          ]),
      ...(rootNode === undefined || providerThread === undefined
        ? []
        : [
            {
              type: "turn-item.updated" as const,
              threadId,
              runId: queuedRun.id,
              nodeId: rootNode.id,
              providerInstanceId: queuedRun.providerInstanceId,
              occurredAt: now,
              payload: {
                id: idAllocator.derive.turnItemFromProviderItem({
                  driver: providerThread.driver,
                  nativeItemId: `queued-start-failure:${queuedRun.id}`,
                }),
                threadId,
                runId: queuedRun.id,
                nodeId: rootNode.id,
                providerThreadId: providerThread.id,
                providerTurnId: null,
                nativeItemRef: null,
                parentItemId: null,
                ordinal: yield* nextTurnItemOrdinal(projection),
                status: "failed" as const,
                title: "Queued provider could not start",
                startedAt: now,
                completedAt: now,
                updatedAt: now,
                type: "error" as const,
                failure,
              },
            },
          ]),
      {
        type: "run.updated",
        threadId,
        runId: queuedRun.id,
        ...(rootNode === undefined ? {} : { nodeId: rootNode.id }),
        providerInstanceId: queuedRun.providerInstanceId,
        occurredAt: now,
        payload: { ...queuedRun, status: "failed", queuePosition: null, completedAt: now },
      },
    ]);
  });

  const isStaleQuestionWake = Effect.fn("Orchestrator.isStaleQuestionWake")(function* (
    projection: Pick<ThreadProjection, "thread" | "subagents">,
    messageId: MessageId,
    notification: ThreadProjection["messages"][number]["notification"],
  ) {
    if (notification?.source.kind !== "delegated_task" || notification.outcome !== "updated")
      return false;
    const source = notification.source;
    const threadId = projection.thread.id;
    const task =
      projection.subagents.find((candidate) => source.taskIds.includes(candidate.id)) ??
      // Command projections omit settled tasks whose result was already handed over.
      (yield* projectionStore
        .getThreadRecords(threadId, ["subagents"], { subagentIds: source.taskIds })
        .pipe(Effect.mapError((cause) => new OrchestratorProjectionError({ threadId, cause }))))
        .subagents[0];
    // An unknown task gives no evidence the question is obsolete.
    if (task === undefined) return false;
    const childThreadId = task.childThreadId;
    if (
      childThreadId === null ||
      ["completed", "failed", "cancelled", "interrupted"].includes(task.status)
    )
      return true;
    const child = yield* projectionStore
      .getThreadRecords(childThreadId, ["runtimeRequests"])
      .pipe(
        Effect.mapError(
          (cause) => new OrchestratorProjectionError({ threadId: childThreadId, cause }),
        ),
      );
    return !child.runtimeRequests.some(
      (request) =>
        request.kind === "user_input" &&
        request.status === "pending" &&
        messageId === `message:delegated-task-question:${threadId}:${request.id}`,
    );
  });

  const cancelStaleQuestionWakes = Effect.fn("Orchestrator.cancelStaleQuestionWakes")(function* (
    projection: ThreadProjection,
  ) {
    const events = yield* Ref.make<Array<DomainEvent>>([]);
    for (const run of projection.runs) {
      if (run.status !== "queued") continue;
      const message = projection.messages.find((candidate) => candidate.id === run.userMessageId);
      if (
        message === undefined ||
        !(yield* isStaleQuestionWake(projection, message.id, message.notification).pipe(
          // A child thread read must not fail the parent's unrelated next queued run.
          Effect.catchTags({
            OrchestratorProjectionError: (cause) =>
              Effect.logWarning("Failed to check a queued task question wake", {
                runId: run.id,
                cause,
              }).pipe(Effect.as(false)),
          }),
        ))
      )
        continue;
      yield* emitQueuedRunCancellation({
        command: {
          type: "queued-run.cancel",
          commandId: CommandId.make(`command:system:stale-question:${run.id}`),
          threadId: projection.thread.id,
          runId: run.id,
        },
        events,
        projection,
        run,
        now: yield* DateTime.now,
      });
    }
    const cancellations = yield* Ref.get(events);
    if (cancellations.length === 0) return false;
    yield* writeSystemEvents(cancellations);
    return true;
  });

  const { selectQueuedRun } = makeSelectQueuedRun(ctx, { cancelStaleQuestionWakes });
  const { holdQueueAfterProviderFailure } = makeHoldQueueAfterProviderFailure(ctx);
  const { resolveQueuedRunIdentity } = makeResolveQueuedRunIdentity(ctx);
  const { planQueuedProviderThread } = makePlanQueuedProviderThread(ctx);
  const { releaseSwitchedSessions } = makeReleaseSwitchedSessions(ctx);
  const { prepareQueuedHandoff } = makePrepareQueuedHandoff(ctx);
  const { prepareQueuedExecution } = makePrepareQueuedExecution(ctx);
  const { buildQueuedTurnItems } = makeBuildQueuedTurnItems(ctx);
  const { writeQueuedRunStart } = makeWriteQueuedRunStart(ctx);
  const startNextQueuedRunOnce = Effect.fn("Orchestrator.startNextQueuedRun")(
    function* (
      threadId: ThreadId,
      options?: {
        readonly failedRunId?: RunId;
        readonly endedRunId?: RunId;
        readonly queuedRunId?: RunId;
        /** Treat the latest executed run as the one that just ended, as its run-end handler would. */
        readonly latestRunEnded?: boolean;
        readonly userStarted?: boolean;
      },
    ) {
      const candidate = yield* selectQueuedRun(threadId, options);
      if (candidate === undefined) return;
      const failureHold = yield* holdQueueAfterProviderFailure(threadId, candidate, options);
      if (failureHold.type === "done") return failureHold.value;
      const identity = yield* resolveQueuedRunIdentity(threadId, candidate);

      const now = yield* DateTime.now;
      const target: QueuedRunStartTarget = { ...identity, now };
      const providerPlan = yield* planQueuedProviderThread(target);
      const sessionsToDetach = yield* releaseSwitchedSessions(target, providerPlan);
      if (sessionsToDetach === undefined) return;
      const handoffPlan = yield* prepareQueuedHandoff(target, providerPlan);
      const execution = yield* prepareQueuedExecution(
        target,
        providerPlan,
        handoffPlan,
        failureHold.endedRunId,
      );
      const startingRun = buildStartingRun(target, providerPlan, handoffPlan, execution);
      const { userTurnItem, handoffTurnItem } = buildQueuedTurnItems(
        target,
        providerPlan,
        handoffPlan,
      );
      yield* writeQueuedRunStart(target, providerPlan, handoffPlan, {
        sessionsToDetach,
        providerThread: execution.providerThread,
        startingRun,
        userTurnItem,
        handoffTurnItem,
        executionIdentityEvents: executionIdentityEvents(target, providerPlan, execution),
      });
    },
    (effect, threadId, options?) =>
      effect.pipe(
        Effect.catch((cause) => failQueuedRunStart(threadId, cause, options?.queuedRunId)),
      ),
  );

  // A provider failure hold leaves buffered wakes unheld, so a second pass starts the first one.
  const startNextQueuedRun = (...args: Parameters<typeof startNextQueuedRunOnce>) =>
    startNextQueuedRunOnce(...args).pipe(
      Effect.flatMap((wakeLeftUnheld) =>
        wakeLeftUnheld === true ? startNextQueuedRunOnce(args[0]) : Effect.void,
      ),
    );
  return {
    failQueuedRunStart,
    isStaleQuestionWake,
    cancelStaleQuestionWakes,
    startNextQueuedRunOnce,
    startNextQueuedRun,
  };
};

export type QueuedRunStart = ReturnType<typeof makeQueuedRunStart>;
