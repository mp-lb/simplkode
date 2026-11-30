import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type { SDKTaskNotificationMessage } from "@anthropic-ai/claude-agent-sdk";
import type { ActiveClaudeTurnContext, ClaudeLiveQueryContext } from "../../sessionState.ts";
import { isClaudeProviderContinuationTurn } from "../../turnRouting.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** Task notifications: wake reports, the roster, and a finished task's subagent outcome. */
export const makeClaudeSdkFrameTaskNotifications = (ctx: ClaudeSessionSdkMessageFrameContext) => {
  const {
    appliedSubagentOutcomes,
    applyBackgroundTaskRosterMessage,
    backgroundedSubagentTaskIds,
    claudeTaskOutcome,
    clearOpaqueBackgroundTaskReplayTombstone,
    discardBufferedSubagentStarts,
    forkedSkillToolUseIdsByTaskId,
    isKnownOpaqueBackgroundTaskOnNativeThread,
    opaqueTaskWakeReport,
    recordWakeReport,
    sessionSubagentsByTaskId,
    updateClaudeSubagentNode,
    wakeBuffers,
  } = ctx;
  const applyTaskNotification = Effect.fnUntraced(function* (
    liveQuery: ClaudeLiveQueryContext,
    context: ActiveClaudeTurnContext,
    message: SDKTaskNotificationMessage,
  ) {
    const isRegistered = (yield* Ref.get(sessionSubagentsByTaskId)).has(message.task_id);
    // A task whose start is still held for the next wake drain has no
    // node to finish yet; hold its outcome behind that start, or the
    // drain replays the start alone and the task stays running.
    if (!isRegistered) {
      yield* Ref.update(wakeBuffers, (current) => {
        const entry = current.get(liveQuery.nativeThreadId);
        if (
          entry === undefined ||
          entry.messages.includes(message) ||
          !entry.messages.some(
            (buffered) =>
              buffered.type === "system" &&
              buffered.subtype === "task_started" &&
              buffered.task_id === message.task_id,
          )
        ) {
          return current;
        }
        return new Map(current).set(liveQuery.nativeThreadId, {
          ...entry,
          messages: [...entry.messages, message],
        });
      });
    }
    if (!appliedSubagentOutcomes.has(message) && isRegistered) {
      yield* discardBufferedSubagentStarts(
        liveQuery.nativeThreadId,
        message.task_id,
        message,
      );
    }
    const wasBackgroundTask = yield* isKnownOpaqueBackgroundTaskOnNativeThread(
      liveQuery.nativeThreadId,
      message.task_id,
    );
    if (!isClaudeProviderContinuationTurn(context.input)) {
      if (wasBackgroundTask) {
        yield* recordWakeReport(
          liveQuery.nativeThreadId,
          message.task_id,
          yield* opaqueTaskWakeReport(liveQuery.nativeThreadId, message),
        );
      } else if (
        !wasBackgroundTask &&
        (yield* Ref.get(backgroundedSubagentTaskIds)).has(message.task_id)
      ) {
        const registered = (yield* Ref.get(sessionSubagentsByTaskId)).get(message.task_id);
        yield* recordWakeReport(liveQuery.nativeThreadId, message.task_id, {
          kind: "subagent",
          label: registered?.task.title ?? undefined,
          outcome: claudeTaskOutcome(message.status),
          childThreadId: registered?.childThreadId,
        });
      }
    }
    yield* Ref.update(backgroundedSubagentTaskIds, (current) => {
      if (!current.has(message.task_id)) return current;
      const updated = new Set(current);
      updated.delete(message.task_id);
      return updated;
    });
    yield* applyBackgroundTaskRosterMessage({
      nativeThreadId: liveQuery.nativeThreadId,
      message,
      activeContext: context,
    });
    if (
      !wasBackgroundTask &&
      !context.ignoredTaskIds.has(message.task_id) &&
      !appliedSubagentOutcomes.has(message)
    ) {
      // A forked skill's summary is only its name; its last reply is the report.
      const result = forkedSkillToolUseIdsByTaskId.delete(message.task_id)
        ? ((yield* Ref.get(sessionSubagentsByTaskId)).get(message.task_id)
            ?.lastAssistantText ?? undefined)
        : message.summary;
      yield* updateClaudeSubagentNode({
        context,
        taskId: message.task_id,
        ...(message.tool_use_id === undefined ? {} : { toolUseId: message.tool_use_id }),
        workflowFrame: message,
        nativeOutcome: message,
        ...(result === undefined ? {} : { result }),
        status:
          message.status === "completed"
            ? "completed"
            : message.status === "stopped"
              ? "cancelled"
              : "failed",
      });
    }
    if (wasBackgroundTask) {
      yield* clearOpaqueBackgroundTaskReplayTombstone(
        liveQuery.nativeThreadId,
        message.task_id,
      );
    }
  });
  return { applyTaskNotification };
};
