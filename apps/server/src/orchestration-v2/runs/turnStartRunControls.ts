import type * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import * as RunExecutionService from "./RunExecutionService.ts";
import type {
  NodeId,
  OrchestrationV2DomainEvent,
  OrchestrationV2ExecutionNode,
  OrchestrationV2ProviderThread,
  OrchestrationV2Run,
  OrchestrationV2RunAttempt,
  OrchestrationV2TurnItem,
  RunId,
  ThreadId,
} from "@mp-lb/simplcode-contracts";
import type { TurnStartContext } from "./turnStartContext.ts";

/**
 * A starting run's controls, the delivery session it starts on, and settling a run that never
 * started.
 */
export const makeTurnStartRunControls = (ctx: TurnStartContext) => {
  const { eventSink, idAllocator, projectionStore } = ctx;
  // Build draining callbacks outside startup scope so they cannot retain full thread history.
  const makeRunControls = (input: {
    readonly threadId: ThreadId;
    readonly runId: RunId;
    readonly attemptId: OrchestrationV2RunAttempt["id"];
    readonly providerThreadId: OrchestrationV2ProviderThread["id"];
    readonly runOrdinal: number;
    readonly cwd: string | null;
    readonly inheritedBackgroundTurnItems: ReturnType<
      typeof RunExecutionService.selectInheritedBackgroundTurnItems
    >;
  }) => {
    const isCurrentAttemptIn = (statuses: ReadonlyArray<OrchestrationV2Run["status"]>) =>
      projectionStore
        .getRun(input.threadId, input.runId)
        .pipe(
          Effect.map(
            (run) => run?.activeAttemptId === input.attemptId && statuses.includes(run.status),
          ),
        );
    const isCurrentAttemptInStatus = (expectedStatus: OrchestrationV2Run["status"]) =>
      isCurrentAttemptIn([expectedStatus]);
    return {
      isCurrentAttemptInStatus,
      loadInheritedBackgroundTurnItems: () =>
        projectionStore.getRuntimeRecoveryProjection(input.threadId).pipe(
          Effect.map((current) =>
            RunExecutionService.selectInheritedBackgroundTurnItems({
              threadId: input.threadId,
              currentProviderThreadId: input.providerThreadId,
              currentRunOrdinal: input.runOrdinal,
              runs: current.runs,
              turnItems: current.turnItems,
            }),
          ),
          Effect.catchCause(() => Effect.succeed(input.inheritedBackgroundTurnItems)),
        ),
      shouldStartProviderTurn: () => isCurrentAttemptInStatus("running"),
      shouldFinalizeRun: () => isCurrentAttemptIn(["starting", "running"]),
      hasUnpairedRunInterruptRequest: () =>
        projectionStore
          .hasUnpairedRunInterruptRequest(
            input.threadId,
            idAllocator.derive.runSignalTurnItem({
              runId: input.runId,
              signal: "interrupt-request",
            }),
            idAllocator.derive.runSignalTurnItem({
              runId: input.runId,
              signal: "interrupt-result",
            }),
          )
          .pipe(Effect.catchCause(() => Effect.succeed(false))),
      loadUnsettledWork: (threadId: ThreadId, nodeIds: ReadonlyArray<NodeId>) =>
        projectionStore
          .getThreadRecords(threadId, ["subagents", "nodes", "turnItems"], {
            nodeIds,
            subagentIds: nodeIds,
            turnItemStatuses: ["pending", "running", "waiting"],
          })
          .pipe(
            Effect.catchTags({
              ProjectionStoreThreadNotFoundError: () =>
                Effect.succeed({ subagents: [], nodes: [], turnItems: [] }),
            }),
          ),
      loadRunInterruptReason: () =>
        projectionStore
          .getThreadRecords(input.threadId, ["turnItems"], {
            turnItemTypes: ["run_interrupt_request"],
            turnItemRunIds: [input.runId],
          })
          .pipe(
            Effect.map(({ turnItems }) => {
              const request = turnItems.find((item) => item.type === "run_interrupt_request");
              return request?.type === "run_interrupt_request" ? request.message : undefined;
            }),
            Effect.catchCause(() => Effect.undefined),
          ),
    };
  };

  const makeDeliverySession = (
    session: ProviderAdapter.ProviderAdapterV2SessionRuntime,
    startWithHandoffs: (
      input: Parameters<ProviderAdapter.ProviderAdapterV2SessionRuntime["startTurn"]>[0],
      compact?: boolean,
    ) => ReturnType<ProviderAdapter.ProviderAdapterV2SessionRuntime["startTurn"]>,
  ) => {
    let deliver: typeof startWithHandoffs | undefined = startWithHandoffs;
    const start = (
      input: Parameters<ProviderAdapter.ProviderAdapterV2SessionRuntime["startTurn"]>[0],
      compact = false,
    ) =>
      Effect.suspend(() => {
        if (deliver !== undefined) return deliver(input, compact);
        return compact && session.compactThread !== undefined
          ? session.compactThread(input)
          : session.startTurn(input);
      }).pipe(
        Effect.ensuring(
          Effect.sync(() => {
            deliver = undefined;
          }),
        ),
      );
    return {
      ...session,
      startTurn: (input: Parameters<typeof session.startTurn>[0]) => start(input),
      // Pending context can prompt a resume, so even a session without native resume takes one.
      resumeTurn: (input: ProviderAdapter.ProviderAdapterV2ResumeTurnInput) =>
        session.resumeTurn === undefined && deliver === undefined
          ? Effect.fail(
              new ProviderAdapter.ProviderAdapterTurnStartError({
                driver: session.driver,
                threadId: input.threadId,
                providerThreadId: input.providerThread.id,
                runId: input.runId,
                cause: new ProviderAdapter.ProviderResumeUnsupportedError({
                  driver: session.driver,
                  providerThreadId: input.providerThread.id,
                }),
              }),
            )
          : start(ProviderAdapter.resumeTurnInput(input)),
      ...(session.compactThread === undefined
        ? {}
        : {
            compactThread: (input: Parameters<typeof session.startTurn>[0]) => start(input, true),
          }),
    };
  };

  const settleRunBeforeStart = Effect.fn("orchestrationV2.providerTurnStart.settleBeforeStart")(
    function* (input: {
      readonly run: OrchestrationV2Run;
      readonly rootNode: OrchestrationV2ExecutionNode;
      readonly attempt: OrchestrationV2RunAttempt;
      readonly turnItems: ReadonlyArray<OrchestrationV2TurnItem>;
      readonly signal: string;
      readonly status: "completed" | "failed";
      readonly now: DateTime.Utc;
      readonly startedAt?: DateTime.Utc;
      readonly providerInstanceId: OrchestrationV2Run["providerInstanceId"];
      readonly itemProviderThreadId: OrchestrationV2ProviderThread["id"] | null;
      readonly item:
        | Pick<Extract<OrchestrationV2TurnItem, { type: "error" }>, "type" | "title" | "failure">
        | Pick<
            Extract<OrchestrationV2TurnItem, { type: "command_execution" }>,
            "type" | "title" | "input" | "output" | "exitCode"
          >;
      readonly providerThreadUpdate?: OrchestrationV2ProviderThread;
    }) {
      const { run, rootNode, attempt, turnItems, now, status } = input;
      const runId = run.id;
      const started = input.startedAt === undefined ? {} : { startedAt: input.startedAt };
      const item: OrchestrationV2TurnItem = {
        id: idAllocator.derive.runSignalTurnItem({ runId, signal: input.signal }),
        threadId: run.threadId,
        runId,
        nodeId: rootNode.id,
        providerThreadId: input.itemProviderThreadId,
        providerTurnId: null,
        nativeItemRef: null,
        parentItemId: null,
        ordinal:
          Math.max(
            0,
            ...turnItems.filter((item) => item.runId === runId).map((item) => item.ordinal),
          ) + 1,
        status,
        startedAt: now,
        completedAt: now,
        updatedAt: now,
        ...input.item,
      };
      const eventPayloads = [
        { type: "turn-item.updated", payload: item },
        { type: "run.updated", payload: { ...run, status, ...started, completedAt: now } },
        {
          type: "run-attempt.updated",
          payload: { ...attempt, status, ...started, completedAt: now },
        },
        {
          type: "node.updated",
          payload: { ...rootNode, status, ...started, completedAt: now },
        },
        ...(input.providerThreadUpdate === undefined
          ? []
          : [
              {
                type: "provider-thread.updated" as const,
                payload: input.providerThreadUpdate,
              },
            ]),
      ] as const;
      const events = yield* Effect.forEach(eventPayloads, (event) =>
        Effect.gen(function* () {
          return {
            ...event,
            id: yield* idAllocator.allocate.event({ threadId: run.threadId }),
            threadId: run.threadId,
            runId,
            nodeId: rootNode.id,
            providerInstanceId: input.providerInstanceId,
            occurredAt: now,
          } satisfies OrchestrationV2DomainEvent;
        }),
      );
      yield* eventSink.writeIfRunCurrent({
        threadId: run.threadId,
        runId,
        activeAttemptId: attempt.id,
        expectedStatus: "starting",
        events,
      });
    },
  );
  return { makeRunControls, makeDeliverySession, settleRunBeforeStart };
};

export type TurnStartRunControls = ReturnType<typeof makeTurnStartRunControls>;
