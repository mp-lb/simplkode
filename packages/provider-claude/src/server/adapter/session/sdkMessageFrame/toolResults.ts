import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { parseClaudeWorkflowRunHandles } from "../../claudeWorkflowProgress.ts";
import type { ActiveClaudeTurnContext, ClaudeLiveQueryContext } from "../../sessionState.ts";
import { CLAUDE_TASK_TOOL_NAMES } from "../../tasks.ts";
import { claudeToolResultSettlesSubagent } from "../../subagents.ts";
import {
  claudeNativeToolOutputValue,
  claudeSubagentResultText,
  claudeToolNonExecutionKind,
  claudeToolResultEntriesFromMessage,
  isClaudeToolResultError,
  parentToolUseIdFromSdkMessage,
  toolNameFromClaudeToolResult,
} from "../../toolResults.ts";
import { EMPTY_CLAUDE_NATIVE_TOOL_INPUT } from "../../tools.ts";
import { makeClaudeSdkFrameTaskLists } from "./taskLists.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** Tool results: workflow run handles, settling subagent launches and tool calls, and the task list. */
export const makeClaudeSdkFrameToolResults = (ctx: ClaudeSessionSdkMessageFrameContext) => {
  const {
    ensureToolCallStarted,
    findToolCall,
    resolveSubagentByToolUseId,
    settleToolCall,
    toolCallsFor,
    updateClaudeSubagentNode,
  } = ctx;
  const { updateTaskListFromToolCall } = makeClaudeSdkFrameTaskLists(ctx);
  const settleToolResults = Effect.fnUntraced(function* (
    liveQuery: ClaudeLiveQueryContext,
    context: ActiveClaudeTurnContext,
    message: SDKMessage,
  ) {
    for (const { toolResult, output } of claudeToolResultEntriesFromMessage(message)) {
      // A foreground fork's stream opens with a placeholder result for its own launch call.
      if (parentToolUseIdFromSdkMessage(message) === toolResult.tool_use_id) continue;
      const subagent = yield* resolveSubagentByToolUseId(context, toolResult.tool_use_id);
      const runHandles = parseClaudeWorkflowRunHandles(claudeNativeToolOutputValue(output));
      if (subagent !== undefined && runHandles !== undefined) {
        yield* updateClaudeSubagentNode({
          context,
          taskId: subagent.task.nativeTaskRef?.nativeId ?? String(subagent.task.id),
          toolUseId: toolResult.tool_use_id,
          workflowRunHandles: runHandles,
          status: "running",
        });
      }
      // Resume tool results only acknowledge delivery; only Agent launch results may settle subagents.
      // Agent tool_uses project as subagent rows and never enter toolCalls.
      if (
        subagent !== undefined &&
        findToolCall(context, toolResult.tool_use_id) === undefined
      ) {
        if (!claudeToolResultSettlesSubagent(toolResult, output)) continue;
        const result = claudeSubagentResultText(output);
        yield* updateClaudeSubagentNode({
          context,
          taskId: subagent.task.nativeTaskRef?.nativeId ?? String(subagent.task.id),
          toolUseId: toolResult.tool_use_id,
          ...(result.length === 0 ? {} : { result }),
          status: isClaudeToolResultError(toolResult) ? "failed" : "completed",
        });
        continue;
      }
      const parentToolUseId = parentToolUseIdFromSdkMessage(message);
      const toolCall =
        findToolCall(context, toolResult.tool_use_id) ??
        (yield* ensureToolCallStarted({
          context,
          nativeItemId: toolResult.tool_use_id,
          toolName: toolNameFromClaudeToolResult(toolResult),
          toolInput: EMPTY_CLAUDE_NATIVE_TOOL_INPUT,
          parentToolUseId,
        }));
      yield* settleToolCall({
        context,
        toolCall,
        registry: toolCallsFor(context, toolCall),
        message,
        toolResult,
        output,
        completedAt: yield* DateTime.now,
      });
      // Subagents write to the session's shared task store, so their
      // task tools update the parent turn's list. Failed or never-run
      // calls changed nothing.
      if (
        claudeToolNonExecutionKind(message, toolResult.tool_use_id) === undefined &&
        !isClaudeToolResultError(toolResult) &&
        CLAUDE_TASK_TOOL_NAMES.has(toolCall.toolName)
      ) {
        yield* updateTaskListFromToolCall({ liveQuery, context, toolCall, output });
      }
    }
  });
  return { settleToolResults };
};
