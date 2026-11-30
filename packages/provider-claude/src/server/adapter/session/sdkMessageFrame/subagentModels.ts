import * as Effect from "effect/Effect";
import type { SDKAssistantMessage } from "@anthropic-ai/claude-agent-sdk";
import {
  canonicalClaudeSubagentModel,
  rememberPendingClaudeSubagentLaunch,
} from "../../subagents.ts";
import type { ActiveClaudeTurnContext } from "../../sessionState.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** The model a subagent's live assistant message reports, for its node or its pending launch. */
export const makeClaudeSdkFrameSubagentModels = (ctx: ClaudeSessionSdkMessageFrameContext) => {
  const {
    modelCatalogCell,
    pendingSubagentLaunchesByToolUseId,
    resolveSubagentByToolUseId,
    updateClaudeSubagentNode,
  } = ctx;
  const updateSubagentModel = Effect.fnUntraced(function* (
    context: ActiveClaudeTurnContext,
    message: SDKAssistantMessage,
  ) {
    const parentToolUseId = message.parent_tool_use_id;
    const snapshotModel =
      typeof message.message.model === "string" ? message.message.model.trim() : "";
    // "<synthetic>" identifies CLI notices, not the subagent model.
    const model =
      snapshotModel.length === 0 || snapshotModel === "<synthetic>"
        ? undefined
        : canonicalClaudeSubagentModel(modelCatalogCell.value, snapshotModel);
    if (parentToolUseId !== null && model !== undefined) {
      const subagent = yield* resolveSubagentByToolUseId(context, parentToolUseId);
      if (subagent === undefined) {
        rememberPendingClaudeSubagentLaunch(
          pendingSubagentLaunchesByToolUseId,
          parentToolUseId,
          { model },
        );
      } else if (subagent.task.status === "running" && subagent.task.model !== model) {
        yield* updateClaudeSubagentNode({
          context,
          taskId: subagent.task.nativeTaskRef?.nativeId ?? String(subagent.task.id),
          toolUseId: parentToolUseId,
          model,
          status: subagent.task.status,
        });
      }
    }
  });
  return { updateSubagentModel };
};
