import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import type { OrchestrationV2PendingBackgroundTask } from "@mp-lb/simplcode-contracts";
import { CLAUDE_PROVIDER } from "../constants.ts";
import type { ActiveClaudeTurnContext } from "../sessionState.ts";
import {
  claudePendingBackgroundTask,
  claudeTaskTypeFromSdkMessage,
  isClaudeBackgroundTasksChangedMessage,
  isClaudeNonSubagentTask,
  parseClaudeBackgroundTaskEntry,
} from "../backgroundTasks.ts";
import { firstStringInputField } from "../tools.ts";
import type { ClaudeSessionInput } from "../adapterContext.ts";
import type { ClaudeSessionState } from "./state.ts";
import type { ClaudeSessionMonitors } from "./monitors.ts";
import type { ClaudeSessionBackgroundTasks } from "./backgroundTasks.ts";

/** Applying Claude's background task roster messages. */
export const makeClaudeSessionRoster = (
  ctx: ClaudeSessionInput
    & ClaudeSessionState
    & ClaudeSessionMonitors
    & ClaudeSessionBackgroundTasks,
) => {
  const {
    activeTurn,
    clearPendingBackgroundTask,
    clearTaskIdFromNativeThreadSet,
    emitProviderThreadRoster,
    endClaudeMonitorTasks,
    heldTurnNotificationsByNativeThread,
    idAllocator,
    isClaudeMonitorTask,
    isWakeEligibleOpaqueBackgroundTaskOnNativeThread,
    lastProviderThreadByNativeThread,
    pendingBackgroundTasksByNativeThread,
    releaseHeldTurnNotifications,
    replacePendingBackgroundTasks,
    rosterForNativeThread,
    subagentToolCalls,
    toolUseIdsByTaskId,
    upsertPendingBackgroundTask,
    wakeEligibleBackgroundTasksByNativeThread,
  } = ctx;
  // Untraced like the roster message handling: it runs for every streamed roster change.
  const emitRosterUpdate = Effect.fnUntraced(function* (
    nativeThreadId: string,
    activeContext: ActiveClaudeTurnContext | null,
  ) {
    const baseThread =
      activeContext?.input.providerThread ??
      (yield* Ref.get(lastProviderThreadByNativeThread)).get(nativeThreadId);
    if (baseThread === undefined) {
      return;
    }
    const status =
      activeContext === null
        ? ("idle" as const)
        : baseThread.status === "idle"
          ? ("active" as const)
          : baseThread.status;
    yield* emitProviderThreadRoster({
      nativeThreadId,
      providerThread: baseThread,
      status,
    });
  });
  const backgroundTaskLaunch = (
    activeContext: ActiveClaudeTurnContext | null,
    toolUseId: string | undefined,
  ): Pick<OrchestrationV2PendingBackgroundTask, "command" | "itemId" | "sourceThreadId"> => {
    // A background subagent keeps launching shells after the root turn settles.
    const launch =
      toolUseId === undefined
        ? undefined
        : (activeContext?.toolCalls.get(toolUseId) ?? subagentToolCalls.get(toolUseId));
    const command =
      launch?.classification.itemType === "command_execution" ||
      launch?.toolName === "Monitor"
        ? firstStringInputField(launch.input, ["command"])
        : undefined;
    if (launch === undefined || command === undefined) return {};
    return {
      command,
      itemId: idAllocator.derive.turnItemFromProviderItem({
        driver: CLAUDE_PROVIDER,
        nativeItemId: launch.nativeItemId,
      }),
      sourceThreadId: launch.threadId,
    };
  };
  const applyBackgroundTaskRosterMessage = Effect.fnUntraced(function* (input: {
    readonly nativeThreadId: string;
    readonly message: SDKMessage;
    readonly activeContext: ActiveClaudeTurnContext | null;
  }) {
    const message = input.message;
    let rosterChanged = false;

    if (isClaudeBackgroundTasksChangedMessage(message)) {
      const roster = Reflect.get(message, "tasks");
      if (!Array.isArray(roster)) {
        return false;
      }
      const nextTasks: OrchestrationV2PendingBackgroundTask[] = [];
      const listedTaskIds = new Set(
        roster.flatMap((entry) => {
          const taskId =
            entry !== null && typeof entry === "object"
              ? Reflect.get(entry, "task_id")
              : undefined;
          return typeof taskId === "string" ? [taskId] : [];
        }),
      );
      const monitorTasks = yield* endClaudeMonitorTasks(
        (taskId, task) =>
          task.nativeThreadId === input.nativeThreadId && !listedTaskIds.has(taskId),
      );
      const toolUseIds = new Map(yield* Ref.get(toolUseIdsByTaskId));
      // A live task keeps its tool call after the bounded map evicts it.
      const current = rosterForNativeThread(
        yield* Ref.get(pendingBackgroundTasksByNativeThread),
        input.nativeThreadId,
      );
      for (const [taskId, task] of current) {
        if (task.nativeItemId !== undefined && !toolUseIds.has(taskId)) {
          toolUseIds.set(taskId, task.nativeItemId);
        }
      }
      for (const entry of roster) {
        const task = parseClaudeBackgroundTaskEntry(entry, monitorTasks, toolUseIds);
        if (task !== null) {
          // A foreground command Claude moved to the background first appears here.
          nextTasks.push({
            ...backgroundTaskLaunch(input.activeContext, task.nativeItemId),
            ...task,
          });
        }
      }
      yield* replacePendingBackgroundTasks(input.nativeThreadId, nextTasks);
      rosterChanged = true;
    } else if (message.type === "system" && message.subtype === "task_started") {
      if (!isClaudeNonSubagentTask(message)) {
        return false;
      }
      const toolUseId = message.tool_use_id?.trim() || undefined;
      if (toolUseId !== undefined) {
        // A foreground command can move to the background later, so remember every one.
        yield* Ref.update(toolUseIdsByTaskId, (current) => {
          const updated = new Map(current).set(message.task_id, toolUseId);
          for (const oldest of updated.keys()) {
            if (updated.size <= 64) break;
            updated.delete(oldest);
          }
          return updated;
        });
      }
      if (message.is_backgrounded === false) {
        return false;
      }
      yield* upsertPendingBackgroundTask(input.nativeThreadId, {
        ...backgroundTaskLaunch(input.activeContext, message.tool_use_id),
        ...claudePendingBackgroundTask({
          taskId: message.task_id,
          taskType: claudeTaskTypeFromSdkMessage(message),
          startedByMonitor: yield* isClaudeMonitorTask({
            nativeThreadId: input.nativeThreadId,
            taskId: message.task_id,
            toolUseId: message.tool_use_id,
          }),
          description:
            typeof message.description === "string" ? message.description : undefined,
          parentTaskId: Reflect.get(message, "parent_task_id"),
          toolUseId,
        }),
      });
      rosterChanged = true;
    } else if (message.type === "system" && message.subtype === "task_notification") {
      yield* endClaudeMonitorTasks((taskId) => taskId === message.task_id);
      yield* Ref.update(toolUseIdsByTaskId, (current) => {
        if (!current.has(message.task_id)) return current;
        const updated = new Map(current);
        updated.delete(message.task_id);
        return updated;
      });
      const turn = input.activeContext;
      const notifiedTask =
        turn !== null &&
        turn === (yield* Ref.get(activeTurn)) &&
        (yield* isWakeEligibleOpaqueBackgroundTaskOnNativeThread(
          input.nativeThreadId,
          message.task_id,
        ))
          ? (rosterForNativeThread(
              yield* Ref.get(pendingBackgroundTasksByNativeThread),
              input.nativeThreadId,
            ).get(message.task_id) ??
            (yield* Ref.get(lastProviderThreadByNativeThread))
              .get(input.nativeThreadId)
              ?.pendingBackgroundTasks?.find((task) => task.taskId === message.task_id))
          : undefined;
      const removed = yield* clearPendingBackgroundTask(
        input.nativeThreadId,
        message.task_id,
      );
      yield* clearTaskIdFromNativeThreadSet(
        wakeEligibleBackgroundTasksByNativeThread,
        input.nativeThreadId,
        message.task_id,
      );
      if (turn !== null && notifiedTask !== undefined) {
        const held = heldTurnNotificationsByNativeThread.get(input.nativeThreadId);
        if (held?.turn === turn) held.tasks.set(notifiedTask.taskId, notifiedTask);
        else {
          yield* releaseHeldTurnNotifications(input.nativeThreadId);
          heldTurnNotificationsByNativeThread.set(input.nativeThreadId, {
            turn,
            tasks: new Map([[notifiedTask.taskId, notifiedTask]]),
          });
        }
      }
      rosterChanged = removed;
    }

    if (!rosterChanged) {
      return false;
    }

    yield* emitRosterUpdate(input.nativeThreadId, input.activeContext);
    return true;
  });
  return { emitRosterUpdate, backgroundTaskLaunch, applyBackgroundTaskRosterMessage };
};

export type ClaudeSessionRoster = ReturnType<typeof makeClaudeSessionRoster>;
