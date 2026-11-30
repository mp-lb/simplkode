import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { isClaudeLocalCommandEcho } from "../../backgroundTasks.ts";
import type { ClaudeLiveQueryContext } from "../../sessionState.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** Frames no turn owns: workflow progress, the roster, wake evidence and late subagent outcomes. */
export const makeClaudeSdkFrameWithoutTurn = (ctx: ClaudeSessionSdkMessageFrameContext) => {
  const {
    applyBackgroundTaskRosterMessage,
    applyWorkflowProgressWithoutTurn,
    bufferWakeMessage,
    claudeTaskOutcome,
    discardBufferedSubagentStarts,
    sessionSubagentsByTaskId,
    settledTurnByNativeThread,
    subagentStopOutcomes,
    updateClaudeSubagentNode,
    wakeBuffers,
  } = ctx;
  const applyFrameWithoutTurn = Effect.fnUntraced(function* (
    liveQuery: ClaudeLiveQueryContext,
    message: SDKMessage,
  ) {
    if (isClaudeLocalCommandEcho(message)) {
      return;
    }
    yield* applyWorkflowProgressWithoutTurn(message);
    // Buffer wake evidence before clearing the task from the roster.
    if (message.type === "system" && message.subtype === "task_notification") {
      yield* bufferWakeMessage({ nativeThreadId: liveQuery.nativeThreadId, message });
      yield* applyBackgroundTaskRosterMessage({
        nativeThreadId: liveQuery.nativeThreadId,
        message,
        activeContext: null,
      });
      const registered = (yield* Ref.get(sessionSubagentsByTaskId)).get(message.task_id);
      const settled = settledTurnByNativeThread.get(liveQuery.nativeThreadId);
      const hasBufferedStart =
        (yield* Ref.get(wakeBuffers))
          .get(liveQuery.nativeThreadId)
          ?.messages.some(
            (entry) =>
              entry.type === "system" &&
              entry.subtype === "task_started" &&
              entry.task_id === message.task_id,
          ) ?? false;
      const canApplyOutcome =
        subagentStopOutcomes.has(message.task_id) ||
        (!hasBufferedStart && registered?.task.workflow === undefined);
      if (registered !== undefined && settled !== undefined && canApplyOutcome) {
        yield* discardBufferedSubagentStarts(
          liveQuery.nativeThreadId,
          message.task_id,
          message,
        );
        yield* updateClaudeSubagentNode({
          context: settled,
          taskId: message.task_id,
          ...(message.tool_use_id === undefined ? {} : { toolUseId: message.tool_use_id }),
          workflowFrame: message,
          nativeOutcome: message,
          result: message.summary,
          status: claudeTaskOutcome(message.status),
          onlyIfRunningInRun: registered.task.runId,
        });
      }
    } else {
      yield* applyBackgroundTaskRosterMessage({
        nativeThreadId: liveQuery.nativeThreadId,
        message,
        activeContext: null,
      });
      yield* bufferWakeMessage({ nativeThreadId: liveQuery.nativeThreadId, message });
    }
  });
  return { applyFrameWithoutTurn };
};
