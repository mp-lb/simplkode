import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import type * as Ref from "effect/Ref";
import type {
  NodeId,
  OrchestrationV2Command,
  OrchestrationV2ConversationMessage,
  OrchestrationV2DelegatedCompletionDelivery,
  OrchestrationV2DomainEvent,
  OrchestrationV2Run,
  OrchestrationV2ServerCommand,
  OrchestrationV2Subagent,
  OrchestrationV2ThreadProjection,
  ProviderInstanceId,
  RunId,
  ThreadId,
} from "@mp-lb/simplcode-contracts";
import { isUndeliveredMailboxSteer } from "./NotificationMailbox.ts";
import { hasLiveRun } from "../runs/runHelpers.ts";
import {
  delegatedCompletionWakeDetail,
  isTerminalDelegatedTaskStatus,
} from "./delegatedTaskHelpers.ts";
import type { OrchestratorContext } from "../commands/orchestratorContext.ts";

/**
 * Delivering a finished delegated task's result to its parent: planning, offering, accepting
 * and disposing deliveries.
 */
export const makeDelegatedCompletionDelivery = (ctx: OrchestratorContext) => {
  const {
    continuationRequests,
    emit,
    emitQueuedRunCancellation,
    getProjectionWithPendingEvents,
    idAllocator,
    mapDelegatedCompletionError,
    projectionStore,
  } = ctx;
  const completionDeliveryRun = (
    projection: Pick<OrchestrationV2ThreadProjection, "messages" | "runs">,
    delivery: OrchestrationV2DelegatedCompletionDelivery | null | undefined,
  ) => {
    if (delivery == null) return undefined;
    const message = projection.messages.find((candidate) => candidate.id === delivery.messageId);
    return projection.runs.find((candidate) => candidate.id === message?.runId);
  };

  const completionDeliveryMessage = (
    projection: Pick<OrchestrationV2ThreadProjection, "messages">,
    delivery: OrchestrationV2DelegatedCompletionDelivery | null | undefined,
  ) =>
    delivery === null || delivery === undefined
      ? undefined
      : projection.messages.find((candidate) => candidate.id === delivery.messageId);

  const isUnobservedAcknowledgement = (
    command: OrchestrationV2ServerCommand,
  ): command is Extract<
    OrchestrationV2ServerCommand,
    { readonly type: "delegated_task.completion-delivery.acknowledge" }
  > & { readonly observedByRunId: null } =>
    command.type === "delegated_task.completion-delivery.acknowledge" &&
    command.observedByRunId === null;

  /** Parent run and wake message events that commit a planDelegatedCompletionDelivery result. */
  const delegatedCompletionPlanEvents = (
    threadId: ThreadId,
    plan: {
      readonly parentRun: OrchestrationV2Run | undefined;
      readonly message: OrchestrationV2ThreadProjection["messages"][number] | undefined;
    },
    threadProviderInstanceId: ProviderInstanceId,
    occurredAt: DateTime.Utc,
  ): ReadonlyArray<Omit<OrchestrationV2DomainEvent, "id">> => [
    ...(plan.parentRun === undefined
      ? []
      : [
          {
            type: "run.updated" as const,
            threadId,
            runId: plan.parentRun.id,
            ...(plan.parentRun.rootNodeId === null ? {} : { nodeId: plan.parentRun.rootNodeId }),
            providerInstanceId: plan.parentRun.providerInstanceId,
            occurredAt,
            payload: plan.parentRun,
          },
        ]),
    ...(plan.message === undefined
      ? []
      : [
          {
            type: "message.updated" as const,
            threadId,
            ...(plan.message.runId === null ? {} : { runId: plan.message.runId }),
            ...(plan.message.nodeId === null ? {} : { nodeId: plan.message.nodeId }),
            providerInstanceId: plan.parentRun?.providerInstanceId ?? threadProviderInstanceId,
            occurredAt,
            payload: plan.message,
          },
        ]),
  ];

  /** The parent records `planDelegatedCompletionDelivery` reads for one task: its run, and the queued wake's message, run and tasks. */
  const readDelegatedCompletionPlanRecords =
    /* The delegated task operation that calls this owns the span. */
    Effect.fnUntraced(function* (parentThreadId: ThreadId, task: OrchestrationV2Subagent) {
      const {
        thread,
        runs: [parentRun],
      } = yield* projectionStore.getThreadRecords(parentThreadId, ["runs"], {
        runIds: task.runId === null ? [] : [task.runId],
      });
      const delivery = parentRun?.delegatedCompletion?.delivery;
      if (delivery == null) return { thread, parentRun, runs: [], messages: [], subagents: [] };
      const { messages } = yield* projectionStore.getThreadRecords(parentThreadId, ["messages"], {
        messageIds: [delivery.messageId],
        messageRoles: ["user"],
      });
      const deliveryRunId = messages[0]?.runId;
      const { runs, subagents } = yield* projectionStore.getThreadRecords(
        parentThreadId,
        ["runs", "subagents"],
        {
          runIds: deliveryRunId == null ? [] : [deliveryRunId],
          subagentIds: [...delivery.taskIds, task.id],
        },
      );
      return { thread, parentRun, runs, messages, subagents };
    });

  const offerDelegatedCompletionDelivery =
    /* This helper runs for individual orchestration events; the enclosing operation owns the span. */
    Effect.fnUntraced(function* (threadId: ThreadId, parentRunId: RunId) {
      const controls = yield* projectionStore.getThreadRecords(threadId, ["runs"], {
        runIds: [parentRunId],
      });
      const parentRun = controls.runs[0];
      const cohort = parentRun?.delegatedCompletion;
      const delivery = cohort?.delivery;
      if (
        parentRun === undefined ||
        cohort?.disposition !== "open" ||
        delivery == null ||
        delivery.taskIds.length === 0 ||
        controls.thread.archivedAt !== null ||
        controls.thread.deletedAt !== null
      )
        return;
      const messages = yield* projectionStore.getThreadRecords(threadId, ["messages"], {
        messageIds: [delivery.messageId],
      });
      const message = messages.messages[0];
      if (message !== undefined) {
        if (message.delegatedCompletion === undefined || message.runId === null) return;
        const runs = yield* projectionStore.getThreadRecords(threadId, ["runs"], {
          runIds: [message.runId],
        });
        const run = runs.runs[0];
        const turns = yield* projectionStore.getThreadRecords(threadId, ["providerTurns"], {
          providerTurnAttemptIds: run?.activeAttemptId == null ? [] : [run.activeAttemptId],
        });
        if (!isUndeliveredMailboxSteer({ ...messages, ...runs, ...turns }, delivery.messageId))
          return;
      }
      const projection = yield* projectionStore.getThreadRecords(threadId, ["providerThreads"], {
        providerThreadIds: parentRun.providerThreadId === null ? [] : [parentRun.providerThreadId],
      });
      const providerThread =
        parentRun.providerThreadId === null
          ? undefined
          : projection.providerThreads.find(
              (candidate) => candidate.id === parentRun.providerThreadId,
            );
      if (providerThread === undefined) {
        return;
      }
      yield* continuationRequests.offer({
        threadId,
        providerThreadId: providerThread.id,
        driver: providerThread.driver,
        detail: null,
        delivery: "message_text",
        delegatedCompletion: {
          parentRunId,
          generation: delivery.generation,
          messageId: delivery.messageId,
        },
      });
    });

  const offerDelegatedCompletionDeliveries =
    /* This helper runs for individual orchestration events; the enclosing operation owns the span. */
    Effect.fnUntraced(function* (threadId: ThreadId) {
      const projection = yield* projectionStore.getThreadRecords(threadId, ["runs"]);
      for (const run of projection.runs) {
        if (
          run.delegatedCompletion?.delivery !== undefined &&
          run.delegatedCompletion.delivery !== null
        ) {
          yield* offerDelegatedCompletionDelivery(threadId, run.id);
        }
      }
    });

  const offerChildTaskDeliveries =
    /* This helper runs for individual orchestration events; the enclosing operation owns the span. */
    Effect.fnUntraced(function* (parentThreadId: ThreadId, childThreadId: ThreadId) {
      // A task's wake lives on the run that requested it; the parent's other wakes are not this child's.
      const { subagents } = yield* projectionStore.getThreadRecords(parentThreadId, ["subagents"], {
        subagentChildThreadIds: [childThreadId],
      });
      const parentRunIds = new Set(
        subagents.flatMap((task) =>
          task.childThreadId === childThreadId && task.runId !== null ? [task.runId] : [],
        ),
      );
      for (const parentRunId of parentRunIds) {
        yield* offerDelegatedCompletionDelivery(parentThreadId, parentRunId);
      }
    });

  /** Marks a wake the provider received delivered and reserves the next one for pending siblings. */
  const acceptDelegatedCompletionDelivery = Effect.fn(
    "Orchestrator.acceptDelegatedCompletionDelivery",
  )(function* (input: {
    readonly command: OrchestrationV2ServerCommand;
    readonly events: Ref.Ref<Array<OrchestrationV2DomainEvent>>;
    readonly projection: Pick<
      OrchestrationV2ThreadProjection,
      "thread" | "runs" | "messages" | "subagents"
    >;
    readonly messageId: OrchestrationV2ConversationMessage["id"];
    readonly now: DateTime.Utc;
  }) {
    const { projection, now } = input;
    const message = projection.messages.find((row) => row.id === input.messageId);
    const ownership = message?.delegatedCompletion;
    const parentRun = projection.runs.find((run) => run.id === ownership?.parentRunId);
    const cohort = parentRun?.delegatedCompletion;
    const delivery = cohort?.delivery;
    if (
      parentRun === undefined ||
      cohort === undefined ||
      cohort.disposition !== "open" ||
      delivery == null ||
      delivery.messageId !== input.messageId ||
      delivery.generation !== ownership?.generation
    ) {
      return undefined;
    }
    const threadId = projection.thread.id;
    const parentIsLive = hasLiveRun({ runs: [parentRun] });
    const pendingTaskIds =
      projection.thread.archivedAt === null && projection.thread.deletedAt === null
        ? projection.subagents
            .filter(
              (task) =>
                task.origin === "app_owned" &&
                task.runId === parentRun.id &&
                task.completionDelivery?.state === "pending" &&
                isTerminalDelegatedTaskStatus(task.status) &&
                (!parentIsLive || task.completionWake === "always"),
            )
            .map((task) => task.id)
        : [];
    const nextDelivery =
      pendingTaskIds.length === 0
        ? null
        : {
            generation: cohort.nextGeneration,
            messageId: yield* mapDelegatedCompletionError(
              idAllocator.allocate.message({
                threadId,
                ordinal:
                  (yield* mapDelegatedCompletionError(projectionStore.getMessageCount(threadId))) +
                  1,
              }),
            ),
            taskIds: pendingTaskIds,
          };
    const emitEvent = emit(input.events, input.command);
    const acceptedIds = new Set(delivery.taskIds);
    const pendingIds = new Set(pendingTaskIds);
    for (const task of projection.subagents) {
      const state = pendingIds.has(task.id)
        ? "claimed"
        : acceptedIds.has(task.id) && task.completionDelivery?.state === "claimed"
          ? "delivered"
          : undefined;
      if (state === undefined) continue;
      yield* emitEvent({
        type: "subagent.updated",
        threadId,
        runId: parentRun.id,
        nodeId: task.id,
        driver: task.driver,
        providerInstanceId: task.providerInstanceId,
        occurredAt: now,
        payload: { ...task, completionDelivery: { state, observedByRunId: null }, updatedAt: now },
      });
    }
    yield* emitEvent({
      type: "run.updated",
      threadId,
      runId: parentRun.id,
      providerInstanceId: parentRun.providerInstanceId,
      occurredAt: now,
      payload: {
        ...parentRun,
        delegatedCompletion: {
          ...cohort,
          nextGeneration: cohort.nextGeneration + (nextDelivery === null ? 0 : 1),
          delivery: nextDelivery,
        },
      },
    });
    return parentRun.id;
  });

  const disposeDelegatedCompletionCohort = Effect.fn(
    "Orchestrator.disposeDelegatedCompletionCohort",
  )(function* (input: {
    readonly command: OrchestrationV2ServerCommand;
    readonly events: Ref.Ref<Array<OrchestrationV2DomainEvent>>;
    readonly projection: Pick<
      OrchestrationV2ThreadProjection,
      "runs" | "subagents" | "messages" | "nodes" | "attempts"
    >;
    readonly parentRunId: RunId;
    readonly disposition: "stopped" | "disposed";
    readonly now: DateTime.Utc;
    readonly cancelQueuedDelivery?: boolean;
    // An interrupted or cancelled wake disposes only the results it carried. The cohort stays
    // open, and its delivery stays the wake's, so the wake's terminal reserves any sibling's result.
    readonly interruptedWakeTaskIds?: ReadonlyArray<NodeId>;
  }) {
    const parentRun = input.projection.runs.find((candidate) => candidate.id === input.parentRunId);
    if (parentRun === undefined) {
      return;
    }
    const cohort = parentRun.delegatedCompletion;
    const tasks = input.projection.subagents.filter(
      (candidate) => candidate.origin === "app_owned" && candidate.runId === input.parentRunId,
    );
    if (cohort === undefined && tasks.length === 0) {
      return;
    }
    const emitEvent = emit(input.events, input.command);
    const wakeTaskIds = input.interruptedWakeTaskIds;
    const keptTaskIds = new Set(
      wakeTaskIds !== undefined && cohort?.disposition === "open"
        ? tasks
            .filter(
              (task) =>
                !wakeTaskIds.includes(task.id) &&
                task.completionDelivery?.state !== "acknowledged" &&
                task.completionDelivery?.state !== "delivered" &&
                task.completionDelivery?.state !== "disposed",
            )
            .map((task) => task.id)
        : [],
    );
    const nextCohort =
      keptTaskIds.size > 0
        ? cohort!
        : ({
            disposition: cohort?.disposition === "disposed" ? "disposed" : input.disposition,
            nextGeneration: cohort?.nextGeneration ?? 1,
            delivery: null,
          } as const);
    yield* emitEvent({
      type: "run.updated",
      threadId: parentRun.threadId,
      runId: parentRun.id,
      ...(parentRun.rootNodeId === null ? {} : { nodeId: parentRun.rootNodeId }),
      providerInstanceId: parentRun.providerInstanceId,
      occurredAt: input.now,
      payload: {
        ...parentRun,
        delegatedCompletion: nextCohort,
      },
    });
    for (const task of tasks) {
      if (
        keptTaskIds.has(task.id) ||
        task.completionDelivery?.state === "acknowledged" ||
        task.completionDelivery?.state === "delivered" ||
        task.completionDelivery?.state === "disposed"
      ) {
        continue;
      }
      yield* emitEvent({
        type: "subagent.updated",
        threadId: parentRun.threadId,
        ...(task.runId === null ? {} : { runId: task.runId }),
        nodeId: task.id,
        driver: task.driver,
        providerInstanceId: task.providerInstanceId,
        occurredAt: input.now,
        payload: {
          ...task,
          completionDelivery: {
            state: "disposed",
            observedByRunId: null,
          },
          updatedAt: input.now,
        },
      });
    }
    const deliveryRun = completionDeliveryRun(input.projection, cohort?.delivery ?? null);
    if (
      keptTaskIds.size === 0 &&
      input.cancelQueuedDelivery !== false &&
      deliveryRun?.status === "queued"
    ) {
      yield* emitQueuedRunCancellation({
        command: input.command,
        events: input.events,
        projection: input.projection,
        run: deliveryRun,
        now: input.now,
      });
    }
  });

  const disposeAllDelegatedCompletionCohorts = (input: {
    readonly command: OrchestrationV2Command;
    readonly events: Ref.Ref<Array<OrchestrationV2DomainEvent>>;
    readonly projection: Pick<
      OrchestrationV2ThreadProjection,
      "runs" | "subagents" | "messages" | "nodes" | "attempts"
    >;
    readonly now: DateTime.Utc;
    readonly cancelQueuedDelivery?: boolean;
  }) =>
    Effect.forEach(
      Array.from(
        new Set([
          ...input.projection.runs
            .filter((run) => run.delegatedCompletion !== undefined)
            .map((run) => run.id),
          ...input.projection.subagents
            .filter((task) => task.origin === "app_owned" && task.runId !== null)
            .map((task) => task.runId!),
        ]),
      ),
      (parentRunId) =>
        disposeDelegatedCompletionCohort({
          ...input,
          parentRunId,
          disposition: "disposed",
        }),
      { concurrency: 1, discard: true },
    );

  const planDelegatedCompletionDelivery = Effect.fn(
    "orchestrationV2.planDelegatedCompletionDelivery",
  )(function* (input: {
    readonly parentProjection: Pick<
      OrchestrationV2ThreadProjection,
      "thread" | "messages" | "runs" | "subagents"
    >;
    readonly parentRun: OrchestrationV2Run | undefined;
    readonly task: OrchestrationV2Subagent;
    readonly updatedTask: OrchestrationV2Subagent;
    readonly now: DateTime.Utc;
  }) {
    const taskDelivery = input.updatedTask.completionDelivery;
    if (
      taskDelivery?.state === "acknowledged" ||
      taskDelivery?.state === "delivered" ||
      taskDelivery?.state === "disposed"
    ) {
      return {
        task: input.updatedTask,
        parentRun: undefined,
        message: undefined,
        offer: false,
      };
    }
    const cohort = input.parentRun?.delegatedCompletion;
    if (
      input.parentRun === undefined ||
      input.parentProjection.thread.archivedAt !== null ||
      input.parentProjection.thread.deletedAt !== null ||
      (cohort !== undefined && cohort.disposition !== "open")
    ) {
      return {
        task: {
          ...input.updatedTask,
          completionDelivery: {
            state: "disposed" as const,
            observedByRunId: null,
          },
        },
        parentRun: undefined,
        message: undefined,
        offer: false,
      };
    }
    // settled_only relies on a blocking wait that ends with the spawning turn; later results need another delivery path.
    if (
      (input.task.completionWake ?? "settled_only") === "settled_only" &&
      hasLiveRun({ runs: [input.parentRun] })
    ) {
      return {
        task: input.updatedTask,
        parentRun: undefined,
        message: undefined,
        offer: false,
      };
    }

    const delivery = cohort?.delivery ?? null;
    const deliveryRun = completionDeliveryRun(input.parentProjection, delivery);
    if (delivery !== null) {
      if (deliveryRun?.status === "queued" && deliveryRun.userMessageId === delivery.messageId) {
        const taskIds = Array.from(new Set([...delivery.taskIds, input.task.id]));
        const message = completionDeliveryMessage(input.parentProjection, delivery);
        const nextCohort = {
          ...cohort!,
          delivery: {
            ...delivery,
            taskIds,
          },
        };
        return {
          task: {
            ...input.updatedTask,
            completionDelivery: {
              state: "claimed" as const,
              observedByRunId: null,
            },
          },
          parentRun: {
            ...input.parentRun,
            delegatedCompletion: nextCohort,
          },
          message:
            message === undefined
              ? undefined
              : {
                  ...message,
                  text: delegatedCompletionWakeDetail(
                    taskIds,
                    input.parentProjection.subagents.map((task) =>
                      task.id === input.updatedTask.id ? input.updatedTask : task,
                    ),
                  ),
                  delegatedCompletion: {
                    parentRunId: input.parentRun.id,
                    generation: delivery.generation,
                    taskIds,
                  },
                  updatedAt: input.now,
                },
          offer: false,
        };
      }
      if (deliveryRun !== undefined) {
        // The terminal-run listener reserves successor wakes; keep racing siblings pending to avoid competing deliveries.
        return {
          task: {
            ...input.updatedTask,
            completionDelivery: {
              state: "pending" as const,
              observedByRunId: null,
            },
          },
          parentRun: undefined,
          message: undefined,
          offer: false,
        };
      }
      const taskIds = Array.from(new Set([...delivery.taskIds, input.task.id]));
      const nextCohort = {
        ...cohort!,
        delivery: {
          ...delivery,
          taskIds,
        },
      };
      return {
        task: {
          ...input.updatedTask,
          completionDelivery: {
            state: "claimed" as const,
            observedByRunId: null,
          },
        },
        parentRun: {
          ...input.parentRun,
          delegatedCompletion: nextCohort,
        },
        message: undefined,
        offer: true,
      };
    }

    const generation = cohort?.nextGeneration ?? 1;
    const messageId = yield* mapDelegatedCompletionError(
      idAllocator.allocate.message({
        threadId: input.parentRun.threadId,
        ordinal:
          (yield* mapDelegatedCompletionError(
            projectionStore.getMessageCount(input.parentRun.threadId),
          )) + 1,
      }),
    );
    const nextCohort = {
      ...cohort,
      disposition: "open" as const,
      nextGeneration: generation + 1,
      delivery: {
        generation,
        messageId,
        taskIds: [input.task.id],
      },
    };
    return {
      task: {
        ...input.updatedTask,
        completionDelivery: {
          state: "claimed" as const,
          observedByRunId: null,
        },
      },
      parentRun: {
        ...input.parentRun,
        delegatedCompletion: nextCohort,
      },
      message: undefined,
      offer: true,
    };
  });

  const dispatchNotificationAccepted = Effect.fn("orchestrationV2.notificationAccepted")(function* (
    command: Extract<OrchestrationV2Command, { type: "notification.delivery.accept" }>,
    events: Ref.Ref<Array<OrchestrationV2DomainEvent>>,
  ) {
    const projection = yield* getProjectionWithPendingEvents(command.threadId, events);
    const now = yield* DateTime.now;
    const parentRunId = yield* acceptDelegatedCompletionDelivery({
      command,
      events,
      projection,
      messageId: command.messageId,
      now,
    });
    if (parentRunId === undefined) {
      yield* emit(
        events,
        command,
      )({
        type: "thread.metadata-updated",
        threadId: command.threadId,
        occurredAt: now,
        payload: projection.thread,
      });
    }
    return parentRunId;
  });
  return {
    completionDeliveryRun,
    completionDeliveryMessage,
    isUnobservedAcknowledgement,
    delegatedCompletionPlanEvents,
    readDelegatedCompletionPlanRecords,
    offerDelegatedCompletionDelivery,
    offerDelegatedCompletionDeliveries,
    offerChildTaskDeliveries,
    acceptDelegatedCompletionDelivery,
    disposeDelegatedCompletionCohort,
    disposeAllDelegatedCompletionCohorts,
    planDelegatedCompletionDelivery,
    dispatchNotificationAccepted,
  };
};

export type DelegatedCompletionDelivery = ReturnType<typeof makeDelegatedCompletionDelivery>;
