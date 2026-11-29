import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import {
  isWorkActive,
  type ProviderSession,
  type ProviderThread,
} from "@mp-lb/simplcode-contracts";
import type { SubagentCall, ThreadState } from "../sessionState.ts";
import { stringField } from "../fields.ts";
import type { OpenCode2SessionInput } from "../adapterContext.ts";
import type { OpenCode2SessionState } from "./state.ts";

/**
 * Thread state: native sessions, their owners, calls and background work, and emitting thread
 * updates.
 */
export const makeOpenCode2SessionThreads = (ctx: OpenCode2SessionInput & OpenCode2SessionState) => {
  const {
    busy,
    childOwners,
    driver,
    events,
    input,
    sessionCell,
    sessionGates,
    shells,
    threads,
  } = ctx;
  const exclusive =
    (providerThread: ProviderThread) =>
    <A, E, R>(effect: Effect.Effect<A, E, R>) => {
      const sessionId = providerThread.nativeThreadRef?.nativeId;
      if (sessionId == null) return effect;
      return sessionGates.withLock(sessionId, effect);
    };
  const emit = (event: ProviderAdapter.ProviderAdapterEvent) =>
    Queue.offer(events, event).pipe(Effect.asVoid);
  const ownerOf = (sessionId: string) => childOwners.get(sessionId) ?? threads.get(sessionId);
  const markUnsettled = (state: ThreadState) => {
    state.unsettled = true;
    state.unsettledStarted = busy.has(state.sessionId);
  };

  const newThreadState = (
    sessionId: string,
    providerThread: ProviderThread,
    directory: string,
    subagent: ThreadState["subagent"],
  ): ThreadState => ({
    sessionId,
    providerThread,
    imageJobs: new Map(),
    goalRevision: 0,
    goalFresh: false,
    goalRefreshing: false,
    active: undefined,
    model: undefined,
    unsettled: false,
    unsettledStarted: false,
    starts: 0,
    directory,
    agent: "build",
    title: undefined,
    rules: undefined,
    policy: input.runtimePolicy,
    grants: [],
    calls: new Map(),
    subagent,
    wakes: [],
    reports: new Map(),
    stoppedChildren: new Set(),
    strandedSteers: new Set(),
    externalPrompts: new Map(),
    mcp: undefined,
    instructions: undefined,
  });

  const rootOf = (state: ThreadState): ThreadState => {
    let current = state;
    while (current.subagent !== undefined) current = current.subagent.call.state;
    return current;
  };

  const sessionsOf = (thread: ThreadState): ReadonlyArray<ThreadState> => [
    thread,
    ...[...threads.values()].filter((state) => {
      for (let above = state.subagent?.call.state; above; above = above.subagent?.call.state) {
        if (above === thread) return true;
      }
      return false;
    }),
  ];

  const runningCalls = (thread: ThreadState): ReadonlyArray<SubagentCall> =>
    sessionsOf(thread).flatMap((state) => [...state.calls.values()]);

  /**
   * The calls a subagent session answers for: the one that launched it and
   * the ones that joined it while it ran.
   */
  const callsAttachedTo = (child: ThreadState): ReadonlyArray<SubagentCall> => {
    const parent = child.subagent?.call.state;
    if (parent === undefined) return [];
    return [...parent.calls.values()].filter((candidate) => candidate.child === child);
  };

  const callsAbove = (sessionId: string) => {
    const calls: Array<SubagentCall> = [];
    let current = threads.get(sessionId);
    while (current?.subagent !== undefined) {
      calls.push(current.subagent.call);
      current = current.subagent.call.state;
    }
    return calls;
  };

  const requestTurn = (sessionId: string) => {
    const state = ownerOf(sessionId);
    if (state === undefined) return undefined;
    const background = callsAbove(sessionId).findLast((call) => call.background);
    if (background !== undefined) {
      return isWorkActive(background.status)
        ? { state, turn: background.turn }
        : undefined;
    }
    return state.active === undefined ? undefined : { state, turn: state.active };
  };

  // A held wake routes its shell launches only when the engine starts its run, so marks wait on the wake.
  const heldLaunch = (state: ThreadState, taskId: string) =>
    sessionsOf(state)
      .flatMap((session) => session.wakes)
      .find((wake) =>
        wake.events.some(
          (event) =>
            event.type === "session.tool.success" &&
            stringField(event.data.metadata, "shellID") === taskId &&
            event.data.metadata?.["exit"] === undefined &&
            event.data.metadata?.["signal"] === undefined &&
            event.data.metadata?.["timeout"] !== true,
        ),
      );

  const owesWork = (state: ThreadState) =>
    [...shells.values()].some((shell) => shell.state === state && shell.running) ||
    [...state.imageJobs.values()].some((job) => job.status === "running") ||
    state.wakes.length > 0 ||
    state.reports.size > 0 ||
    (state.subagent !== undefined && busy.has(state.sessionId)) ||
    [...state.calls.values()].some((call) => call.background);

  const hasBackground = (thread: ThreadState) => sessionsOf(thread).some(owesWork);

  const emitProviderThread = Effect.fnUntraced(function* (state: ThreadState) {
    const pendingBackgroundWork = hasBackground(state);
    state.publishedBackgroundWork = pendingBackgroundWork;
    yield* emit({
      type: "provider_thread.updated",
      driver,
      providerThread: state.providerThread,
      pendingBackgroundWork,
      ...(state.sessionScopedBackground === true ? { sessionScoped: true } : {}),
    });
  });

  const setSessionStatus =
    /* Provider events include streaming deltas; avoid a span for each update. */
    Effect.fnUntraced(function* (
      status: ProviderSession["status"],
      lastError: string | null,
    ) {
      // The session is shared by every thread on this instance and is persisted
      // once per attached thread, so a repeat of the same state is not worth a write.
      if (sessionCell.value.status === status && sessionCell.value.lastError === lastError) return;
      sessionCell.value = { ...sessionCell.value, status, lastError, updatedAt: yield* DateTime.now };
      yield* emit({ type: "provider_session.updated", driver, providerSession: sessionCell.value });
    });

  const syncRoster = Effect.fnUntraced(function* (state: ThreadState) {
    const roster: Array<import("@mp-lb/simplcode-contracts").PendingBackgroundTask> =
      runningCalls(state)
        .filter((call) => call.background)
        .map((call) => ({
          taskId: call.nativeId,
          kind: "subagent" as const,
          ...(call.title?.trim() ? { description: call.title.trim() } : {}),
          ...(call.child?.subagent === undefined
            ? {}
            : { childThreadId: call.child.subagent.appThread.id }),
        }));
    for (const [taskId, shell] of shells) {
      if (shell.running && sessionsOf(state).includes(shell.state)) {
        roster.push({
          taskId,
          kind: "command",
          description: shell.command,
          ...(shell.state.subagent === undefined
            ? {}
            : { parentTaskId: shell.state.subagent.call.nativeId }),
        });
      }
    }
    const imageTasks = sessionsOf(state).flatMap((session) =>
      [...session.imageJobs.entries()].flatMap(([taskId, job]) =>
        job.status === "running"
          ? [
              {
                taskId,
                kind: "background_task" as const,
                description: `Image generation (${job.model})`,
              },
            ]
          : [],
      ),
    );
    const allTasks = roster.concat(imageTasks);
    const current = state.providerThread.pendingBackgroundTasks ?? [];
    if (
      state.publishedBackgroundWork === hasBackground(state) &&
      current.length === allTasks.length &&
      current.every(
        (task, index) =>
          task.taskId === allTasks[index]?.taskId &&
          task.description === allTasks[index]?.description &&
          task.awaited === allTasks[index]?.awaited &&
          (task.kind === "subagent" ? task.childThreadId : undefined) ===
            (allTasks[index]?.kind === "subagent" ? allTasks[index]?.childThreadId : undefined),
      )
    ) {
      return;
    }
    state.providerThread = {
      ...state.providerThread,
      pendingBackgroundTasks: allTasks,
      updatedAt: yield* DateTime.now,
    };
    yield* emitProviderThread(state);
  });

  const syncRosterAncestors = Effect.fnUntraced(function* (state: ThreadState) {
    let current: ThreadState | undefined = state;
    while (current !== undefined) {
      yield* syncRoster(current);
      current = current.subagent?.call.state;
    }
  });
  return {
    exclusive,
    emit,
    ownerOf,
    markUnsettled,
    newThreadState,
    rootOf,
    sessionsOf,
    runningCalls,
    callsAttachedTo,
    callsAbove,
    requestTurn,
    heldLaunch,
    owesWork,
    hasBackground,
    emitProviderThread,
    setSessionStatus,
    syncRoster,
    syncRosterAncestors,
  };
};

export type OpenCode2SessionThreads = ReturnType<typeof makeOpenCode2SessionThreads>;
