import type { SDKAssistantMessage } from "@anthropic-ai/claude-agent-sdk";
import { claudeSignedOutMessage } from "../../../ClaudeHome.ts";
import { resolveClaudeReportedModelSlug } from "../../../ClaudeModelCatalog.ts";
import type { ActiveClaudeTurnContext } from "../../sessionState.ts";
import { claudeUsageLimitResetAt, isClaudeBlockedAssistantRateLimit } from "../../turnResults.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** What a live root assistant message tells the turn: its model, cursor, rate limit and sign-in state. */
export const makeClaudeSdkFrameRootAssistantMessages = (
  ctx: ClaudeSessionSdkMessageFrameContext,
) => {
  const { adapterOptions, modelCatalogCell, path } = ctx;
  const recordRootAssistantMessage = (
    context: ActiveClaudeTurnContext,
    message: SDKAssistantMessage,
  ) => {
    if (message.parent_tool_use_id === null) {
      // CLI notices and API errors arrive as assistant messages from "<synthetic>".
      if (message.message.model && message.message.model !== "<synthetic>") {
        context.rootModels.add(message.message.model);
        context.executedModel = resolveClaudeReportedModelSlug(
          modelCatalogCell.value,
          message.message.model,
        );
      }
      // Subagent uuids exist only in the sidechain transcript, so resume and fork cannot target them.
      context.nativeMessageCursor = message.uuid;
      context.latestAssistantRateLimit =
        message.error === "rate_limit" ? { type: null, resetAt: null } : null;
      if (message.error === "rate_limit" && isClaudeBlockedAssistantRateLimit(message)) {
        const info = message.api_error_params.rate_limit_info;
        const overageAllowed =
          info.overageStatus === "allowed" ||
          info.overageStatus === "allowed_warning" ||
          info.isUsingOverage === true ||
          info.overageInUse === true;
        if (!overageAllowed) {
          context.latestAssistantRateLimit = {
            type: typeof info.rateLimitType === "string" ? info.rateLimitType : "unknown",
            resetAt: claudeUsageLimitResetAt(info.resetsAt),
          };
        }
      }
      if (message.error === "authentication_failed") {
        context.authenticationFailureMessage = claudeSignedOutMessage({
          configDir: adapterOptions.environment.CLAUDE_CONFIG_DIR,
          cwd: path.resolve(context.input.runtimePolicy.cwd ?? "."),
        });
      }
    }
  };
  return { recordRootAssistantMessage };
};
