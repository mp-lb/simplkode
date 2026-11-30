import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type { SDKTaskProgressMessage } from "@anthropic-ai/claude-agent-sdk";
import { hasClaudeWorkflowSnapshot } from "../../claudeWorkflowProgress.ts";
import type { ActiveClaudeTurnContext, ClaudeLiveQueryContext } from "../../sessionState.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** Task progress: a subagent's progress line and workflow telemetry. */
export const makeClaudeSdkFrameTaskProgress = (ctx: ClaudeSessionSdkMessageFrameContext) => {
  const {
    hasPendingBackgroundTaskOnNativeThread,
    sessionSubagentsByTaskId,
    updateClaudeSubagentNode,
  } = ctx;
  const applyTaskProgress = Effect.fnUntraced(function* (
    liveQuery: ClaudeLiveQueryContext,
    context: ActiveClaudeTurnContext,
    message: SDKTaskProgressMessage,
  ) {
    const progress = message.description.trim();
    const isBackgroundTask = yield* hasPendingBackgroundTaskOnNativeThread(
      liveQuery.nativeThreadId,
      message.task_id,
    );
    const carriesWorkflowTelemetry = hasClaudeWorkflowSnapshot(message);
    const isWorkflowCoordinator =
      (yield* Ref.get(sessionSubagentsByTaskId)).get(message.task_id)?.task.workflow !==
      undefined;
    if (
      (carriesWorkflowTelemetry || (progress.length > 0 && !isWorkflowCoordinator)) &&
      !context.ignoredTaskIds.has(message.task_id) &&
      !isBackgroundTask
    ) {
      yield* updateClaudeSubagentNode({
        context,
        taskId: message.task_id,
        ...(message.tool_use_id === undefined ? {} : { toolUseId: message.tool_use_id }),
        ...(progress.length === 0 ? {} : { progress }),
        workflowFrame: message,
        status: "running",
      });
    }
  });
  return { applyTaskProgress };
};
