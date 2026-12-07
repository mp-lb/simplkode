import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type * as EffectAcpSchema from "@mp-lb/simplkode-effect-acp/compat";
import { parseSessionUpdateEvent } from "../../runtimeModel.ts";
import type { BackgroundWorkReport } from "@mp-lb/simplkode-provider-core/server/notification";
import type { ActiveAcpTurn } from "../sessionState.ts";
import { toolStatus } from "../tools.ts";
import type { AcpSessionInput } from "../adapterContext.ts";
import type { AcpSessionState } from "./state.ts";

/** Background tasks and detached commands: which run, which ended and what they report. */
export const makeAcpSessionBackgroundTasks = (ctx: AcpSessionInput & AcpSessionState) => {
  const {
    activeTurn,
    detachedBackgroundCommands,
    endedBackgroundTaskIdLimit,
    endedBackgroundTaskIds,
    endedDetachedBackgroundCommandLimit,
    flavor,
    runningBackgroundTaskIds,
    wakeReports,
  } = ctx;
  const recordWakeReport = Effect.fnUntraced(function* (
    key: string,
    report: BackgroundWorkReport,
  ) {
    const context = yield* Ref.get(activeTurn);
    if (context !== null && !context.promptSettled && !context.finalized) return;
    yield* Ref.update(wakeReports, ({ reports, offered }) => ({
      reports: new Map(reports).set(key, report),
      offered,
    }));
  });
  const detachedBackgroundCommandTurn = (taskId: string) =>
    Ref.get(detachedBackgroundCommands).pipe(Effect.map((turns) => turns.get(taskId)));
  /** The turn a background task's terminal belongs to: its detached turn, else the live one. */
  const backgroundCommandTurn = Effect.fnUntraced(function* (taskId: string) {
    const detached = yield* detachedBackgroundCommandTurn(taskId);
    if (detached !== undefined) return detached;
    const active = yield* Ref.get(activeTurn);
    return active?.finalized === false ? active : undefined;
  });
  const detachBackgroundCommands = (context: ActiveAcpTurn) =>
    Ref.update(detachedBackgroundCommands, (current) => {
      const next = new Map(current);
      for (const taskId of context.backgroundCommands.keys()) next.set(taskId, context);
      const ended = [...next].filter(([taskId, turn]) => {
        const toolCallId = turn.toolCallIdsByBackgroundTaskId.get(taskId);
        const tool = toolCallId === undefined ? undefined : turn.tools.get(toolCallId);
        const status = tool === undefined ? "completed" : toolStatus(tool.status);
        return status !== "pending" && status !== "running";
      });
      for (const [taskId] of ended.slice(0, -endedDetachedBackgroundCommandLimit)) {
        next.delete(taskId);
      }
      return next;
    });

  const setBackgroundTaskRunning =
    /* Provider events include streaming deltas; avoid a span for each update. */
    Effect.fnUntraced(function* (taskId: string, running: boolean) {
      if (running && (yield* Ref.get(endedBackgroundTaskIds)).has(taskId)) {
        return;
      }
      yield* Ref.update(runningBackgroundTaskIds, (current) => {
        if (current.has(taskId) === running) return current;
        const next = new Set(current);
        if (running) {
          next.add(taskId);
        } else {
          next.delete(taskId);
        }
        return next;
      });
    });

  const markBackgroundTaskEnded = (taskId: string) =>
    Ref.update(endedBackgroundTaskIds, (current) => {
      if (current.has(taskId)) return current;
      const next = new Set(current).add(taskId);
      for (const oldest of next) {
        if (next.size <= endedBackgroundTaskIdLimit) break;
        next.delete(oldest);
      }
      return next;
    }).pipe(Effect.andThen(setBackgroundTaskRunning(taskId, false)));

  const applyBackgroundTaskMutationRunning = (mutation: {
    readonly taskId: string;
    readonly status: "running" | "completed" | "failed";
  }) =>
    mutation.status === "running"
      ? setBackgroundTaskRunning(mutation.taskId, true)
      : markBackgroundTaskEnded(mutation.taskId);

  const trackRunningBackgroundTools =
    /* Provider events include streaming deltas; avoid a span for each update. */
    Effect.fnUntraced(function* (
      notification: EffectAcpSchema.SessionNotification,
    ): Effect.fn.Return<void> {
      if (flavor.extractBackgroundTaskId === undefined) return;
      for (const event of parseSessionUpdateEvent(notification).events) {
        if (event._tag !== "ToolCallUpdated") continue;
        const toolCall = flavor.normalizeToolCall?.(event.toolCall) ?? event.toolCall;
        const taskId = flavor.extractBackgroundTaskId(toolCall);
        if (taskId === undefined) continue;
        const status = toolStatus(toolCall.status);
        yield* setBackgroundTaskRunning(taskId, status === "pending" || status === "running");
      }
    });
  return {
    recordWakeReport,
    detachedBackgroundCommandTurn,
    backgroundCommandTurn,
    detachBackgroundCommands,
    setBackgroundTaskRunning,
    markBackgroundTaskEnded,
    applyBackgroundTaskMutationRunning,
    trackRunningBackgroundTools,
  };
};

export type AcpSessionBackgroundTasks = ReturnType<typeof makeAcpSessionBackgroundTasks>;
