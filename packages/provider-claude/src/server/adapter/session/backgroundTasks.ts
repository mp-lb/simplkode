import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import type {
  PendingBackgroundTask,
  ProviderThread,
} from "@mp-lb/simplkode-contracts";
import type { BackgroundWorkReport } from "@mp-lb/simplkode-provider-core/server/notification";
import { CLAUDE_PROVIDER } from "../constants.ts";
import {
  claudePendingBackgroundTasksFromRoster,
  isClaudeRootTurnFrame,
} from "../backgroundTasks.ts";
import { isClaudeSleepTimer } from "../sleepTimers.ts";
import type { ClaudeSessionState } from "./state.ts";
import type { ClaudeSessionMonitors } from "./monitors.ts";
import type { ClaudeSessionEvents } from "./events.ts";
import type { ClaudeSessionWakeReports } from "./wakeReports.ts";

/** The background task roster of each native thread: pending, awaited and wake-eligible tasks. */
export const makeClaudeSessionBackgroundTasks = (
  ctx: ClaudeSessionState & ClaudeSessionMonitors & ClaudeSessionEvents & ClaudeSessionWakeReports,
) => {
  const {
    absorbedWakes,
    activeTurn,
    awaitedBackgroundTasksByNativeThread,
    userActionTasksByNativeThread,
    claudeTaskOutcome,
    clearWakeReports,
    emitProviderEvent,
    endClaudeMonitorTasks,
    goalsByNativeThread,
    heldTurnNotificationsByNativeThread,
    lastKnownOpaqueTasks,
    lastProviderThreadByNativeThread,
    opaqueBackgroundTaskReplayTombstonesByNativeThread,
    pendingBackgroundTasksByNativeThread,
    possibleEarlyWakeNativeThreads,
    publishedPendingBackgroundTasks,
    rememberProviderThread,
    requestedContinuations,
    scheduledWakeupsByNativeThread,
    session,
    wakeBuffers,
    wakeEligibleBackgroundTasksByNativeThread,
  } = ctx;
  // Reads the roster, so call it before the notification clears the task from it.
  const opaqueTaskWakeReport = Effect.fnUntraced(function* (
    nativeThreadId: string,
    message: Extract<SDKMessage, { readonly subtype: "task_notification" }>,
  ): Effect.fn.Return<BackgroundWorkReport> {
    const task =
      rosterForNativeThread(
        yield* Ref.get(pendingBackgroundTasksByNativeThread),
        nativeThreadId,
      ).get(message.task_id) ?? (yield* Ref.get(lastKnownOpaqueTasks)).get(message.task_id);
    yield* Ref.update(lastKnownOpaqueTasks, (current) => {
      if (!current.has(message.task_id)) return current;
      const updated = new Map(current);
      updated.delete(message.task_id);
      return updated;
    });
    const outcome = claudeTaskOutcome(message.status);
    const label = task?.description;
    switch (task?.kind) {
      case "subagent":
        return { kind: "subagent", label, outcome, childThreadId: task.childThreadId };
      case "monitor":
      case "background_task":
        return { kind: task.kind, label, outcome };
      case "command":
      case undefined:
        return { kind: "command", label, outcome };
    }
  });
  const rosterForNativeThread = (
    all: ReadonlyMap<string, Map<string, PendingBackgroundTask>>,
    nativeThreadId: string,
  ): Map<string, PendingBackgroundTask> =>
    all.get(nativeThreadId) ?? new Map<string, PendingBackgroundTask>();
  const hasPendingBackgroundTaskOnNativeThread = (nativeThreadId: string, taskId: string) =>
    Ref.get(pendingBackgroundTasksByNativeThread).pipe(
      Effect.map((all) => rosterForNativeThread(all, nativeThreadId).has(taskId)),
    );
  const taskIdSetForNativeThread = (
    all: ReadonlyMap<string, Set<string>>,
    nativeThreadId: string,
  ): Set<string> => all.get(nativeThreadId) ?? new Set<string>();
  const addTaskIdsToNativeThreadSet = (
    ref: Ref.Ref<Map<string, Set<string>>>,
    nativeThreadId: string,
    taskIds: ReadonlyArray<string>,
  ) =>
    Ref.update(ref, (current) => {
      if (taskIds.length === 0) {
        return current;
      }
      const next = new Set(taskIdSetForNativeThread(current, nativeThreadId));
      let changed = false;
      for (const taskId of taskIds) {
        if (!next.has(taskId)) {
          next.add(taskId);
          changed = true;
        }
      }
      return changed ? new Map(current).set(nativeThreadId, next) : current;
    });
  const clearTaskIdFromNativeThreadSet = (
    ref: Ref.Ref<Map<string, Set<string>>>,
    nativeThreadId: string,
    taskId: string,
  ) =>
    Ref.update(ref, (current) => {
      const existing = taskIdSetForNativeThread(current, nativeThreadId);
      if (!existing.has(taskId)) {
        return current;
      }
      const next = new Set(existing);
      next.delete(taskId);
      const updated = new Map(current);
      if (next.size === 0) {
        updated.delete(nativeThreadId);
      } else {
        updated.set(nativeThreadId, next);
      }
      return updated;
    });
  const clearNativeThreadTaskIdSet = (
    ref: Ref.Ref<Map<string, Set<string>>>,
    nativeThreadId: string,
  ) =>
    Ref.update(ref, (current) => {
      if (!current.has(nativeThreadId)) {
        return current;
      }
      const updated = new Map(current);
      updated.delete(nativeThreadId);
      return updated;
    });
  const isWakeEligibleOpaqueBackgroundTaskOnNativeThread = (
    nativeThreadId: string,
    taskId: string,
  ) =>
    Ref.get(wakeEligibleBackgroundTasksByNativeThread).pipe(
      Effect.map((all) => taskIdSetForNativeThread(all, nativeThreadId).has(taskId)),
    );
  const hasOpaqueBackgroundTaskReplayTombstoneOnNativeThread = (
    nativeThreadId: string,
    taskId: string,
  ) =>
    Ref.get(opaqueBackgroundTaskReplayTombstonesByNativeThread).pipe(
      Effect.map((all) => taskIdSetForNativeThread(all, nativeThreadId).has(taskId)),
    );
  const isKnownOpaqueBackgroundTaskOnNativeThread =
    /* Provider events include streaming deltas; avoid a span for each update. */
    Effect.fnUntraced(function* (nativeThreadId: string, taskId: string) {
      if (yield* hasPendingBackgroundTaskOnNativeThread(nativeThreadId, taskId)) {
        return true;
      }
      if (yield* isWakeEligibleOpaqueBackgroundTaskOnNativeThread(nativeThreadId, taskId)) {
        return true;
      }
      return yield* hasOpaqueBackgroundTaskReplayTombstoneOnNativeThread(
        nativeThreadId,
        taskId,
      );
    });
  const markWakeEligibleOpaqueBackgroundTasks = (
    nativeThreadId: string,
    taskIds: ReadonlyArray<string>,
  ) =>
    addTaskIdsToNativeThreadSet(
      wakeEligibleBackgroundTasksByNativeThread,
      nativeThreadId,
      taskIds,
    );
  const consumeWakeEligibilityForBufferedNotification =
    /* Provider events include streaming deltas; avoid a span for each update. */
    Effect.fnUntraced(function* (nativeThreadId: string, taskId: string) {
      yield* clearTaskIdFromNativeThreadSet(
        wakeEligibleBackgroundTasksByNativeThread,
        nativeThreadId,
        taskId,
      );
      yield* addTaskIdsToNativeThreadSet(
        opaqueBackgroundTaskReplayTombstonesByNativeThread,
        nativeThreadId,
        [taskId],
      );
    });
  const clearOpaqueBackgroundTaskReplayTombstone = (nativeThreadId: string, taskId: string) =>
    clearTaskIdFromNativeThreadSet(
      opaqueBackgroundTaskReplayTombstonesByNativeThread,
      nativeThreadId,
      taskId,
    );
  const releaseHeldTurnNotifications = Effect.fnUntraced(function* (nativeThreadId: string) {
    const held = heldTurnNotificationsByNativeThread.get(nativeThreadId);
    if (held === undefined) return;
    heldTurnNotificationsByNativeThread.delete(nativeThreadId);
    for (const taskId of held.tasks.keys()) {
      yield* clearTaskIdFromNativeThreadSet(
        wakeEligibleBackgroundTasksByNativeThread,
        nativeThreadId,
        taskId,
      );
    }
  });
  // Untraced with roster emission: this runs for each streamed roster update.
  const owedWakeTasksForNativeThread = Effect.fnUntraced(function* (nativeThreadId: string) {
    const previous = (yield* Ref.get(lastProviderThreadByNativeThread)).get(nativeThreadId);
    const roster = rosterForNativeThread(
      yield* Ref.get(pendingBackgroundTasksByNativeThread),
      nativeThreadId,
    );
    const tasks: PendingBackgroundTask[] = [];
    const held =
      heldTurnNotificationsByNativeThread.get(nativeThreadId)?.tasks.values() ?? [];
    for (const task of [...(previous?.pendingBackgroundTasks ?? []), ...held]) {
      if (
        !tasks.some((owed) => owed.taskId === task.taskId) &&
        !roster.has(task.taskId) &&
        (yield* isKnownOpaqueBackgroundTaskOnNativeThread(nativeThreadId, task.taskId))
      )
        tasks.push(task);
    }
    return tasks;
  });
  const emitProviderThreadRoster = Effect.fnUntraced(function* (input: {
    readonly nativeThreadId: string;
    readonly providerThread: ProviderThread;
    readonly status?: ProviderThread["status"];
  }) {
    const roster = rosterForNativeThread(
      yield* Ref.get(pendingBackgroundTasksByNativeThread),
      input.nativeThreadId,
    );
    const awaitedTaskIds = taskIdSetForNativeThread(
      yield* Ref.get(awaitedBackgroundTasksByNativeThread),
      input.nativeThreadId,
    );
    const owedWakeTasks = yield* owedWakeTasksForNativeThread(input.nativeThreadId);
    const now = yield* DateTime.now;
    const providerThread: ProviderThread = {
      ...input.providerThread,
      providerSessionId: session.id,
      ...(input.status === undefined ? {} : { status: input.status }),
      pendingBackgroundTasks: [
        ...publishedPendingBackgroundTasks(
          input.nativeThreadId, roster, awaitedTaskIds,
          taskIdSetForNativeThread(yield* Ref.get(userActionTasksByNativeThread), input.nativeThreadId),
        ),
        ...owedWakeTasks,
      ],
      ...(goalsByNativeThread.has(input.nativeThreadId)
        ? { goal: goalsByNativeThread.get(input.nativeThreadId) ?? null }
        : {}),
      updatedAt: now,
    };
    yield* rememberProviderThread(providerThread);
    yield* emitProviderEvent({
      type: "provider_thread.updated",
      driver: CLAUDE_PROVIDER,
      providerThread,
      pendingBackgroundWork: owedWakeTasks.length > 0,
    });
  });
  const rememberOpaqueTasks = (tasks: ReadonlyArray<PendingBackgroundTask>) =>
    tasks.length === 0
      ? Effect.void
      : Ref.update(lastKnownOpaqueTasks, (current) => {
          const updated = new Map(current);
          for (const task of tasks) updated.set(task.taskId, task);
          for (const oldest of updated.keys()) {
            if (updated.size <= 64) break;
            updated.delete(oldest);
          }
          return updated;
        });
  const replacePendingBackgroundTasks =
    /* Provider events include streaming deltas; avoid a span for each update. */
    Effect.fnUntraced(function* (
      nativeThreadId: string,
      tasks: ReadonlyArray<PendingBackgroundTask>,
    ) {
      yield* Ref.update(pendingBackgroundTasksByNativeThread, (current) => {
        const updated = new Map(current);
        if (tasks.length === 0) {
          updated.delete(nativeThreadId);
        } else {
          updated.set(
            nativeThreadId,
            new Map(
              tasks.map((task) => {
                const previous = current.get(nativeThreadId)?.get(task.taskId);
                return [task.taskId, { ...previous, ...task }] as const;
              }),
            ),
          );
        }
        return updated;
      });
      yield* rememberOpaqueTasks(tasks);
      if (tasks.length > 0) {
        yield* markWakeEligibleOpaqueBackgroundTasks(
          nativeThreadId,
          tasks.map((task) => task.taskId),
        );
      }
      const listed = new Set(tasks.map((task) => task.taskId));
      const keepListed = (current: Map<string, Set<string>>) => {
        const awaited = current.get(nativeThreadId);
        if (awaited === undefined) return current;
        const kept = new Set([...awaited].filter((taskId) => listed.has(taskId)));
        if (kept.size === awaited.size) return current;
        const updated = new Map(current);
        if (kept.size === 0) updated.delete(nativeThreadId);
        else updated.set(nativeThreadId, kept);
        return updated;
      };
      yield* Ref.update(awaitedBackgroundTasksByNativeThread, keepListed);
      yield* Ref.update(userActionTasksByNativeThread, keepListed);
    });
  const upsertPendingBackgroundTask =
    /* Provider events include streaming deltas; avoid a span for each update. */
    Effect.fnUntraced(function* (
      nativeThreadId: string,
      task: PendingBackgroundTask,
    ) {
      const startedWait = yield* Ref.modify(
        pendingBackgroundTasksByNativeThread,
        (current) => {
          const roster = new Map(rosterForNativeThread(current, nativeThreadId));
          const previous = roster.get(task.taskId);
          const startedWait =
            task.kind === "monitor"
              ? previous?.kind !== "monitor"
              : task.kind === "command" &&
                previous?.command === undefined &&
                isClaudeSleepTimer(task.command);
          roster.set(task.taskId, task);
          return [startedWait, new Map(current).set(nativeThreadId, roster)] as const;
        },
      );
      if (startedWait) {
        yield* addTaskIdsToNativeThreadSet(
          awaitedBackgroundTasksByNativeThread,
          nativeThreadId,
          [task.taskId],
        );
      }
      yield* rememberOpaqueTasks([task]);
      yield* markWakeEligibleOpaqueBackgroundTasks(nativeThreadId, [task.taskId]);
    });
  const clearPendingBackgroundTask = (nativeThreadId: string, taskId: string) =>
    Ref.modify(pendingBackgroundTasksByNativeThread, (current) => {
      const roster = rosterForNativeThread(current, nativeThreadId);
      if (!roster.has(taskId)) {
        return [false, current] as const;
      }
      const nextRoster = new Map(roster);
      nextRoster.delete(taskId);
      const updated = new Map(current);
      if (nextRoster.size === 0) {
        updated.delete(nativeThreadId);
      } else {
        updated.set(nativeThreadId, nextRoster);
      }
      return [true, updated] as const;
    }).pipe(
      Effect.tap(() =>
        Effect.all([
          clearTaskIdFromNativeThreadSet(awaitedBackgroundTasksByNativeThread, nativeThreadId, taskId),
          clearTaskIdFromNativeThreadSet(userActionTasksByNativeThread, nativeThreadId, taskId),
        ]),
      ),
    );
  const clearPendingBackgroundTasksForNativeThread =
    /* Provider events include streaming deltas; avoid a span for each update. */
    Effect.fnUntraced(function* (nativeThreadId: string) {
      yield* Ref.update(pendingBackgroundTasksByNativeThread, (current) => {
        if (!current.has(nativeThreadId)) {
          return current;
        }
        const updated = new Map(current);
        updated.delete(nativeThreadId);
        return updated;
      });
      yield* clearNativeThreadTaskIdSet(userActionTasksByNativeThread, nativeThreadId);
      yield* clearNativeThreadTaskIdSet(awaitedBackgroundTasksByNativeThread, nativeThreadId);
      yield* endClaudeMonitorTasks((_taskId, task) => task.nativeThreadId === nativeThreadId);
    });
  const forgetAbsorbedWake = (nativeThreadId: string) =>
    Ref.update(absorbedWakes, (current) => {
      if (!current.has(nativeThreadId)) return current;
      const updated = new Set(current);
      updated.delete(nativeThreadId);
      return updated;
    });
  const clearWakeStateForNativeThread =
    /* Provider events include streaming deltas; avoid a span for each update. */
    Effect.fnUntraced(function* (nativeThreadId: string) {
      yield* clearWakeReports(nativeThreadId);
      yield* Ref.update(wakeBuffers, (current) => {
        if (!current.has(nativeThreadId)) {
          return current;
        }
        const updated = new Map(current);
        updated.delete(nativeThreadId);
        return updated;
      });
      yield* Ref.update(requestedContinuations, (current) => {
        if (!current.has(nativeThreadId)) {
          return current;
        }
        const updated = new Map(current);
        updated.delete(nativeThreadId);
        return updated;
      });
      yield* forgetAbsorbedWake(nativeThreadId);
    });
  const releaseContinuationLatch = (nativeThreadId: string) =>
    Ref.update(requestedContinuations, (current) => {
      if (!current.has(nativeThreadId)) return current;
      const updated = new Map(current);
      updated.delete(nativeThreadId);
      return updated;
    });
  // Claude runs one root turn at a time, so a user turn's result also ends a wake turn it
  // folded in. The continuation replays that wake's buffered frames but gets no result of its own.
  const markAbsorbedWake = Effect.fnUntraced(function* (nativeThreadId: string) {
    const latch = (yield* Ref.get(requestedContinuations)).get(nativeThreadId);
    if (latch !== undefined && latch.retired !== null) {
      yield* releaseContinuationLatch(nativeThreadId);
      return;
    }
    const messages = (yield* Ref.get(wakeBuffers)).get(nativeThreadId)?.messages ?? [];
    const lastResult = messages.findLastIndex((entry) => entry.type === "result");
    if (!messages.slice(lastResult + 1).some(isClaudeRootTurnFrame)) return;
    yield* Ref.update(absorbedWakes, (current) => new Set(current).add(nativeThreadId));
    if (latch !== undefined && latch.end === undefined) {
      yield* Ref.update(requestedContinuations, (current) =>
        new Map(current).set(nativeThreadId, {
          ...latch,
          end: messages.findLast(isClaudeRootTurnFrame),
        }),
      );
    }
  });
  // The SDK emits no initial roster; reset roster and wake eligibility when opening a live query.
  const resetBackgroundTaskStateForNativeThreadProcess = Effect.fnUntraced(function* (
    nativeThreadId: string,
    options?: {
      readonly status?: ProviderThread["status"];
      /** The process exited on its own, taking work whose outcome had not reached the agent. */
      readonly exitedUnexpectedly?: boolean;
    },
  ) {
    const roster = rosterForNativeThread(
      yield* Ref.get(pendingBackgroundTasksByNativeThread),
      nativeThreadId,
    );
    const hadRoster = roster.size > 0;
    const remembered = (yield* Ref.get(lastProviderThreadByNativeThread)).get(nativeThreadId);
    const hadPersistedRoster = (remembered?.pendingBackgroundTasks?.length ?? 0) > 0;
    const priorOpaqueTombstones = taskIdSetForNativeThread(
      yield* Ref.get(opaqueBackgroundTaskReplayTombstonesByNativeThread),
      nativeThreadId,
    );
    const bufferedTaskNotificationIds = new Set<string>();
    const buffered = (yield* Ref.get(wakeBuffers)).get(nativeThreadId);
    if (buffered !== undefined) {
      for (const message of buffered.messages) {
        if (message.type === "system" && message.subtype === "task_notification") {
          bufferedTaskNotificationIds.add(message.task_id);
        }
      }
    }
    const preservedOpaqueTombstones = [...priorOpaqueTombstones].filter((taskId) =>
      bufferedTaskNotificationIds.has(taskId),
    );
    // Idle outcomes reach Claude only through a wake; a requested one still delivers its buffer.
    const wakeRequested = (yield* Ref.get(requestedContinuations)).has(nativeThreadId);
    const lostBackgroundTasks =
      options?.exitedUnexpectedly === true
        ? [
            ...claudePendingBackgroundTasksFromRoster(
              roster,
              taskIdSetForNativeThread(
                yield* Ref.get(awaitedBackgroundTasksByNativeThread),
                nativeThreadId,
              ),
            ),
            ...(yield* owedWakeTasksForNativeThread(nativeThreadId)),
          ].filter((task) => !(wakeRequested && bufferedTaskNotificationIds.has(task.taskId)))
        : [];
    scheduledWakeupsByNativeThread.delete(nativeThreadId);
    possibleEarlyWakeNativeThreads.delete(nativeThreadId);
    heldTurnNotificationsByNativeThread.delete(nativeThreadId);
    yield* clearPendingBackgroundTasksForNativeThread(nativeThreadId);
    yield* clearNativeThreadTaskIdSet(
      wakeEligibleBackgroundTasksByNativeThread,
      nativeThreadId,
    );
    yield* clearNativeThreadTaskIdSet(
      opaqueBackgroundTaskReplayTombstonesByNativeThread,
      nativeThreadId,
    );
    if (preservedOpaqueTombstones.length > 0) {
      yield* addTaskIdsToNativeThreadSet(
        opaqueBackgroundTaskReplayTombstonesByNativeThread,
        nativeThreadId,
        preservedOpaqueTombstones,
      );
    }
    if (remembered === undefined) {
      return;
    }
    if (lostBackgroundTasks.length > 0 && remembered.appThreadId !== null) {
      yield* emitProviderEvent({
        type: "background_work.lost",
        driver: CLAUDE_PROVIDER,
        threadId: remembered.appThreadId,
        providerThreadId: remembered.id,
        tasks: lostBackgroundTasks,
      });
    }
    if (!hadRoster && !hadPersistedRoster) {
      return;
    }
    const activeContext = yield* Ref.get(activeTurn);
    const status =
      options?.status ??
      (activeContext === null
        ? ("idle" as const)
        : remembered.status === "idle"
          ? ("active" as const)
          : remembered.status);
    yield* emitProviderThreadRoster({
      nativeThreadId,
      providerThread: remembered,
      status,
    });
  });
  return {
    opaqueTaskWakeReport,
    rosterForNativeThread,
    hasPendingBackgroundTaskOnNativeThread,
    taskIdSetForNativeThread,
    addTaskIdsToNativeThreadSet,
    clearTaskIdFromNativeThreadSet,
    clearNativeThreadTaskIdSet,
    isWakeEligibleOpaqueBackgroundTaskOnNativeThread,
    hasOpaqueBackgroundTaskReplayTombstoneOnNativeThread,
    isKnownOpaqueBackgroundTaskOnNativeThread,
    markWakeEligibleOpaqueBackgroundTasks,
    consumeWakeEligibilityForBufferedNotification,
    clearOpaqueBackgroundTaskReplayTombstone,
    releaseHeldTurnNotifications,
    owedWakeTasksForNativeThread,
    emitProviderThreadRoster,
    rememberOpaqueTasks,
    replacePendingBackgroundTasks,
    upsertPendingBackgroundTask,
    clearPendingBackgroundTask,
    clearPendingBackgroundTasksForNativeThread,
    forgetAbsorbedWake,
    clearWakeStateForNativeThread,
    releaseContinuationLatch,
    markAbsorbedWake,
    resetBackgroundTaskStateForNativeThreadProcess,
  };
};

export type ClaudeSessionBackgroundTasks = ReturnType<typeof makeClaudeSessionBackgroundTasks>;
