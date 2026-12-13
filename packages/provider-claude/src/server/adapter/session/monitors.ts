import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Ref from "effect/Ref";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import type { PendingBackgroundTask } from "@mp-lb/simplkode-contracts";
import {
  isClaudeEmptyTaskNotificationSuccess,
  isClaudeTaskNotificationOriginResult,
} from "../turnRouting.ts";
import {
  claudeToolResultBlocksFromAssistantMessage,
  claudeToolResultBlocksFromUserMessage,
  claudeToolUseBlocksFromAssistantMessage,
} from "../toolResults.ts";
import {
  CLAUDE_SCHEDULED_WAKEUP_EARLY_FIRE_MARGIN_MS,
  CLAUDE_SCHEDULED_WAKEUP_TASK,
  claudePendingBackgroundTasksFromRoster,
  isClaudeTurnStartMessage,
} from "../backgroundTasks.ts";
import type { ClaudeSessionState } from "./state.ts";

/** Claude's Monitor tool and scheduled wake-ups, and the opaque background tasks they leave. */
export const makeClaudeSessionMonitors = (ctx: ClaudeSessionState) => {
  const {
    activeTurn,
    claudeMonitors,
    monitorEventWakeStarts,
    possibleEarlyWakeNativeThreads,
    possibleScheduledWakeStarts,
    scheduleWakeupCalls,
    scheduledWakeupsByNativeThread,
    taskOutputTails,
  } = ctx;
  // Waits for the tail's last read so its output lands before the call settles.
  const stopTaskOutputTail = (toolUseId: string) =>
    Effect.suspend(() => {
      const tail = taskOutputTails.get(toolUseId);
      if (tail === undefined) return Effect.void;
      taskOutputTails.delete(toolUseId);
      return Deferred.succeed(tail.stop, undefined).pipe(
        Effect.andThen(Fiber.await(tail.fiber)),
        Effect.asVoid,
      );
    });
  const trackClaudeMonitorCalls = (message: SDKMessage) => {
    const started = claudeToolUseBlocksFromAssistantMessage(message).flatMap((toolUse) =>
      toolUse.name === "Monitor" ? [toolUse.id] : [],
    );
    const returned = [
      ...claudeToolResultBlocksFromAssistantMessage(message),
      ...claudeToolResultBlocksFromUserMessage(message),
    ].map((toolResult) => toolResult.tool_use_id);
    if (started.length === 0 && returned.length === 0) return Effect.void;
    return Ref.update(claudeMonitors, (current) => {
      const linked = new Set([...current.tasks.values()].map((task) => task.toolUseId));
      const opened = started.filter((id) => !linked.has(id) && !current.calls.has(id));
      const closed = returned.filter((id) => current.calls.has(id));
      if (opened.length === 0 && closed.length === 0) return current;
      const calls = new Set([...current.calls, ...opened]);
      for (const id of closed) calls.delete(id);
      return { ...current, calls };
    });
  };
  const trackClaudeScheduledWakeup = Effect.fnUntraced(function* (
    nativeThreadId: string,
    message: SDKMessage,
  ) {
    if (isClaudeTurnStartMessage(message)) {
      const scheduledFor = scheduledWakeupsByNativeThread.get(nativeThreadId);
      if (scheduledFor === undefined) return;
      const now = DateTime.toEpochMillis(yield* DateTime.now);
      if (now >= scheduledFor - CLAUDE_SCHEDULED_WAKEUP_EARLY_FIRE_MARGIN_MS) {
        possibleScheduledWakeStarts.add(message);
      }
      if (now >= scheduledFor) {
        scheduledWakeupsByNativeThread.delete(nativeThreadId);
      } else if (
        (yield* Ref.get(activeTurn)) === null &&
        now >= scheduledFor - CLAUDE_SCHEDULED_WAKEUP_EARLY_FIRE_MARGIN_MS
      ) {
        possibleEarlyWakeNativeThreads.add(nativeThreadId);
      }
      return;
    }
    // A task notification also starts a turn by itself, so an early turn is the wake only
    // when its result is not a task notification's.
    if (message.type === "result") {
      if (
        possibleEarlyWakeNativeThreads.delete(nativeThreadId) &&
        !isClaudeTaskNotificationOriginResult(message)
      ) {
        scheduledWakeupsByNativeThread.delete(nativeThreadId);
      }
      return;
    }
    for (const toolUse of claudeToolUseBlocksFromAssistantMessage(message)) {
      if (toolUse.name === "ScheduleWakeup") scheduleWakeupCalls.add(toolUse.id);
    }
    if (message.type !== "user") return;
    const returned = claudeToolResultBlocksFromUserMessage(message).filter((toolResult) =>
      scheduleWakeupCalls.delete(toolResult.tool_use_id),
    );
    if (returned.length === 0) return;
    const result = message.tool_use_result;
    const scheduledFor =
      returned.length === 1 && typeof result === "object" && result !== null
        ? Reflect.get(result, "scheduledFor")
        : undefined;
    // stop:true reports scheduledFor 0. A failed call also clears: losing the hold early
    // is recoverable, a hold that outlives its wakeup is not.
    possibleEarlyWakeNativeThreads.delete(nativeThreadId);
    if (typeof scheduledFor === "number" && scheduledFor > 0) {
      scheduledWakeupsByNativeThread.set(nativeThreadId, scheduledFor);
    } else {
      scheduledWakeupsByNativeThread.delete(nativeThreadId);
    }
  });
  const publishedPendingBackgroundTasks = (
    nativeThreadId: string | null,
    roster: ReadonlyMap<string, PendingBackgroundTask>,
    awaitedTaskIds: ReadonlySet<string>,
    userActionTaskIds?: ReadonlySet<string>,
  ): ReadonlyArray<PendingBackgroundTask> => {
    const tasks = claudePendingBackgroundTasksFromRoster(roster, awaitedTaskIds, userActionTaskIds);
    return nativeThreadId !== null && scheduledWakeupsByNativeThread.has(nativeThreadId)
      ? [...tasks, CLAUDE_SCHEDULED_WAKEUP_TASK]
      : tasks;
  };
  const isClaudeMonitorTask = (input: {
    readonly nativeThreadId: string;
    readonly taskId: string;
    readonly toolUseId: string | undefined;
  }) =>
    Ref.modify(claudeMonitors, (current) => {
      if (current.tasks.has(input.taskId)) return [true, current] as const;
      if (input.toolUseId === undefined || !current.calls.has(input.toolUseId)) {
        return [false, current] as const;
      }
      const calls = new Set(current.calls);
      calls.delete(input.toolUseId);
      const tasks = new Map(current.tasks).set(input.taskId, {
        toolUseId: input.toolUseId,
        nativeThreadId: input.nativeThreadId,
      });
      return [true, { calls, tasks }] as const;
    });
  const endClaudeMonitorTasks = (
    ended: (taskId: string, task: { readonly nativeThreadId: string }) => boolean,
  ) =>
    Ref.modify(claudeMonitors, (current) => {
      const endedIds = [...current.tasks].filter(([taskId, task]) => ended(taskId, task));
      if (endedIds.length === 0) return [current.tasks, current] as const;
      const tasks = new Map(current.tasks);
      for (const [taskId] of endedIds) tasks.delete(taskId);
      return [tasks, { ...current, tasks }] as const;
    });
  const hasRunningClaudeMonitor = (nativeThreadId: string) =>
    Ref.get(claudeMonitors).pipe(
      Effect.map((current) =>
        [...current.tasks.values()].some((task) => task.nativeThreadId === nativeThreadId),
      ),
    );
  // The buffer's first wake is a Monitor event: its result, once known, is a task notification's.
  const isClaudeMonitorEventWake = (messages: ReadonlyArray<SDKMessage>) => {
    const startIndex = messages.findIndex(isClaudeTurnStartMessage);
    const start = messages[startIndex];
    if (start === undefined || !monitorEventWakeStarts.has(start)) return false;
    const result = messages
      .slice(startIndex + 1)
      .find(
        (entry) => entry.type === "result" && !isClaudeEmptyTaskNotificationSuccess(entry),
      );
    return result === undefined || isClaudeTaskNotificationOriginResult(result);
  };
  const claudeTaskOutcome = (status: "completed" | "failed" | "stopped") =>
    status === "completed" ? "completed" : status === "stopped" ? "cancelled" : "failed";
  return {
    stopTaskOutputTail,
    trackClaudeMonitorCalls,
    trackClaudeScheduledWakeup,
    publishedPendingBackgroundTasks,
    isClaudeMonitorTask,
    endClaudeMonitorTasks,
    hasRunningClaudeMonitor,
    isClaudeMonitorEventWake,
    claudeTaskOutcome,
  };
};

export type ClaudeSessionMonitors = ReturnType<typeof makeClaudeSessionMonitors>;
