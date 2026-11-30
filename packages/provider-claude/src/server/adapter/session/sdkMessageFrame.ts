import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import type { ClaudeAgentSdkQuerySession } from "../queryTypes.ts";
import { isClaudeBackgroundTasksChangedMessage } from "../backgroundTasks.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./sdkMessageFrame/context.ts";
import { makeClaudeSdkFramePromptSuggestions } from "./sdkMessageFrame/promptSuggestions.ts";
import { makeClaudeSdkFrameBeforeRouting } from "./sdkMessageFrame/beforeRouting.ts";
import { makeClaudeSdkFrameRateLimits } from "./sdkMessageFrame/rateLimits.ts";
import { makeClaudeSdkFrameWithoutTurn } from "./sdkMessageFrame/withoutTurn.ts";
import { makeClaudeSdkFrameUnansweredRequests } from "./sdkMessageFrame/unansweredRequests.ts";
import { makeClaudeSdkFrameModPanes } from "./sdkMessageFrame/modPanes.ts";
import { makeClaudeSdkFrameStreamEvents } from "./sdkMessageFrame/streamEvents.ts";
import { makeClaudeSdkFrameAssistantSnapshots } from "./sdkMessageFrame/assistantSnapshots.ts";
import { makeClaudeSdkFrameRootAssistantMessages } from "./sdkMessageFrame/rootAssistantMessages.ts";
import { makeClaudeSdkFrameCompaction } from "./sdkMessageFrame/compaction.ts";
import { makeClaudeSdkFrameSystemNotices } from "./sdkMessageFrame/systemNotices.ts";
import { makeClaudeSdkFrameApiRetries } from "./sdkMessageFrame/apiRetries.ts";
import { makeClaudeSdkFrameAssistantUsage } from "./sdkMessageFrame/assistantUsage.ts";
import { makeClaudeSdkFrameSubagentModels } from "./sdkMessageFrame/subagentModels.ts";
import { makeClaudeSdkFramePendingSubagentFrames } from "./sdkMessageFrame/pendingSubagentFrames.ts";
import { makeClaudeSdkFrameTaskStarts } from "./sdkMessageFrame/taskStarts.ts";
import { makeClaudeSdkFrameSessionTitles } from "./sdkMessageFrame/sessionTitles.ts";
import { makeClaudeSdkFrameTaskProgress } from "./sdkMessageFrame/taskProgress.ts";
import { makeClaudeSdkFrameTaskNotifications } from "./sdkMessageFrame/taskNotifications.ts";
import { makeClaudeSdkFrameToolUses } from "./sdkMessageFrame/toolUses.ts";
import { makeClaudeSdkFrameToolResults } from "./sdkMessageFrame/toolResults.ts";
import { makeClaudeSdkFrameAssistantReplies } from "./sdkMessageFrame/assistantReplies.ts";
import { makeClaudeSdkFrameTaskNotificationResults } from "./sdkMessageFrame/taskNotificationResults.ts";
import { recordClaudeFallbackResultText } from "./sdkMessageFrame/fallbackText.ts";
import { makeClaudeSdkFrameResults } from "./sdkMessageFrame/results.ts";

/** Translating one SDK message into provider events: messages, tools, thinking, results, subagents and tasks. */
export const makeClaudeSessionSdkMessageFrame = (ctx: ClaudeSessionSdkMessageFrameContext) => {
  const {
    activeTurn,
    applyBackgroundTaskRosterMessage,
    queryContext,
    settledTurnForSubagentFrame,
    trackClaudeGoal,
  } = ctx;
  const { offerPromptSuggestion } = makeClaudeSdkFramePromptSuggestions(ctx);
  const { trackFrameBeforeRouting } = makeClaudeSdkFrameBeforeRouting(ctx);
  const { applyRateLimitEvent } = makeClaudeSdkFrameRateLimits(ctx);
  const { applyFrameWithoutTurn } = makeClaudeSdkFrameWithoutTurn(ctx);
  const { trackUnansweredRequest } = makeClaudeSdkFrameUnansweredRequests(ctx);
  const { failOnFocusedModPane } = makeClaudeSdkFrameModPanes(ctx);
  const { applyStreamEvent } = makeClaudeSdkFrameStreamEvents(ctx);
  const { applyAssistantSnapshot } = makeClaudeSdkFrameAssistantSnapshots(ctx);
  const { recordRootAssistantMessage } = makeClaudeSdkFrameRootAssistantMessages(ctx);
  const { applyCompactionStatus, applyCompactionBoundary, resetConversation } =
    makeClaudeSdkFrameCompaction(ctx);
  const { emitSystemNotice } = makeClaudeSdkFrameSystemNotices(ctx);
  const { applyApiRetry } = makeClaudeSdkFrameApiRetries(ctx);
  const { recordAssistantUsage } = makeClaudeSdkFrameAssistantUsage(ctx);
  const { updateSubagentModel } = makeClaudeSdkFrameSubagentModels(ctx);
  const { holdPendingSubagentFrame } = makeClaudeSdkFramePendingSubagentFrames(ctx);
  const { applyTaskStarted } = makeClaudeSdkFrameTaskStarts(ctx);
  const { applySessionTitle } = makeClaudeSdkFrameSessionTitles(ctx);
  const { applyTaskProgress } = makeClaudeSdkFrameTaskProgress(ctx);
  const { applyTaskNotification } = makeClaudeSdkFrameTaskNotifications(ctx);
  const { startToolUses } = makeClaudeSdkFrameToolUses(ctx);
  const { settleToolResults } = makeClaudeSdkFrameToolResults(ctx);
  const { applyAssistantReply } = makeClaudeSdkFrameAssistantReplies(ctx);
  const { dropTaskNotificationResult } = makeClaudeSdkFrameTaskNotificationResults(ctx);
  const { applyResult } = makeClaudeSdkFrameResults(ctx);
  const handleSdkMessageFrame = Effect.fnUntraced(function* (input: {
    readonly query: ClaudeAgentSdkQuerySession;
    readonly message: SDKMessage;
    readonly replayed?: boolean;
  }) {
    const liveQuery = yield* Ref.get(queryContext);
    if (liveQuery?.query !== input.query) {
      return;
    }

    const message = input.message;
    if (message.type === "prompt_suggestion") {
      yield* offerPromptSuggestion(liveQuery, message);
      return;
    }
    yield* trackFrameBeforeRouting(liveQuery, message);
    if (message.type === "rate_limit_event") {
      yield* applyRateLimitEvent(liveQuery, message);
      return;
    }
    const context =
      (yield* Ref.get(activeTurn)) ??
      (yield* settledTurnForSubagentFrame(liveQuery.nativeThreadId, message));
    if (context === null) {
      yield* applyFrameWithoutTurn(liveQuery, message);
      return;
    }
    yield* trackUnansweredRequest({ query: input.query, liveQuery, context, message });
    if (yield* failOnFocusedModPane(liveQuery, context, message)) {
      return;
    }
    yield* trackClaudeGoal({ nativeThreadId: liveQuery.nativeThreadId, context, message });

    if (message.type === "stream_event" && !message.parent_tool_use_id) {
      yield* applyStreamEvent(context, message);
      return;
    }
    const snapshot = yield* applyAssistantSnapshot(context, message);

    if (message.type === "assistant" && input.replayed !== true) {
      recordRootAssistantMessage(context, message);
    }

    yield* applyCompactionStatus(context, message);

    // Every trigger discards the conversation, so reset whatever the trigger is.
    if (message.type === "conversation_reset") {
      yield* resetConversation(context);
      return;
    }

    if (
      message.type === "system" &&
      (message.subtype === "compact_boundary" ||
        (message.subtype === "status" && message.status === "compacting"))
    ) {
      yield* applyCompactionBoundary(context, message);
      return;
    }

    if (
      message.type === "system" &&
      (message.subtype === "model_refusal_fallback" ||
        (message.subtype === "informational" && message.level !== "info"))
    ) {
      yield* emitSystemNotice(context, message);
      return;
    }

    if (message.type === "system" && message.subtype === "api_retry") {
      yield* applyApiRetry(context, message);
      return;
    }

    if (message.type === "assistant" && input.replayed !== true) {
      yield* recordAssistantUsage(context, message);
      yield* updateSubagentModel(context, message);
    }

    if (yield* holdPendingSubagentFrame(context, message)) {
      return;
    }

    if (isClaudeBackgroundTasksChangedMessage(message)) {
      yield* applyBackgroundTaskRosterMessage({
        nativeThreadId: liveQuery.nativeThreadId,
        message,
        activeContext: context,
      });
      return;
    }

    if (message.type === "system" && message.subtype === "task_started") {
      yield* applyTaskStarted(liveQuery, context, message);
    }

    yield* applySessionTitle(liveQuery, context, message);

    if (message.type === "system" && message.subtype === "task_progress") {
      yield* applyTaskProgress(liveQuery, context, message);
    }

    if (message.type === "system" && message.subtype === "task_notification") {
      yield* applyTaskNotification(liveQuery, context, message);
    }

    yield* startToolUses(context, message);
    yield* settleToolResults(liveQuery, context, message);

    if (yield* applyAssistantReply(context, message, snapshot)) {
      return;
    }

    if (yield* dropTaskNotificationResult(liveQuery, context, message)) {
      return;
    }

    recordClaudeFallbackResultText(context, message);

    if (message.type === "result") {
      yield* applyResult(liveQuery, context, message);
    }
  });
  return { handleSdkMessageFrame };
};

export type ClaudeSessionSdkMessageFrame = ReturnType<typeof makeClaudeSessionSdkMessageFrame>;
