import * as Effect from "effect/Effect";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { mcpToolPresentation } from "@mp-lb/simplkode-provider-core/server/mcpToolPresentation";
import type { ActiveClaudeTurnContext } from "../../sessionState.ts";
import { claudeTodoSteps } from "../../tasks.ts";
import { rememberClaudeSubagentLaunch } from "../../subagents.ts";
import {
  claudeToolPresentationsFromAssistantMessage,
  claudeToolUseBlocksFromAssistantMessage,
  parentToolUseIdFromSdkMessage,
} from "../../toolResults.ts";
import { claudeNativeToolInputFromUnknown } from "../../tools.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** Tool uses in an assistant message: subagent launches, TodoWrite plans and tool calls. */
export const makeClaudeSdkFrameToolUses = (ctx: ClaudeSessionSdkMessageFrameContext) => {
  const {
    emitClaudePlanProjection,
    ensureToolCallStarted,
    modelCatalogCell,
    pendingSubagentLaunchesByToolUseId,
  } = ctx;
  const startToolUses = Effect.fnUntraced(function* (
    context: ActiveClaudeTurnContext,
    message: SDKMessage,
  ) {
    const toolPresentations = claudeToolPresentationsFromAssistantMessage(message);
    for (const toolUse of claudeToolUseBlocksFromAssistantMessage(message)) {
      const nativeToolInput = claudeNativeToolInputFromUnknown(toolUse.input);
      if (toolUse.name === "Agent") {
        rememberClaudeSubagentLaunch(
          modelCatalogCell.value,
          context,
          pendingSubagentLaunchesByToolUseId,
          toolUse.id,
          nativeToolInput,
          parentToolUseIdFromSdkMessage(message),
        );
        continue;
      }
      if (toolUse.name === "TodoWrite" && parentToolUseIdFromSdkMessage(message) === null) {
        yield* emitClaudePlanProjection({
          context,
          nativeItemId: toolUse.id,
          kind: "todo_list",
          steps: claudeTodoSteps(nativeToolInput),
        }).pipe(Effect.orDie);
      }
      yield* ensureToolCallStarted({
        context,
        nativeItemId: toolUse.id,
        toolName: toolUse.name,
        toolInput: nativeToolInput,
        parentToolUseId: parentToolUseIdFromSdkMessage(message),
        presentation:
          toolPresentations.get(toolUse.id) ??
          mcpToolPresentation({
            toolName: toolUse.name.replace(/^mcp__claude_ai_/u, "mcp__"),
          }),
      });
    }
  });
  return { startToolUses };
};
