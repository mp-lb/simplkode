import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Ref from "effect/Ref";
import { field, text } from "../unknownField.ts";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { makeProviderFailure } from "@mp-lb/simplcode-provider-core/server/failure";
import type { ClaudeAgentSdkQuerySession } from "../queryTypes.ts";
import type { ActiveClaudeTurnContext } from "../sessionState.ts";
import {
  claudeEchoedPromptUuids,
  claudeFrameToolUseIds,
  claudePromptLifecycle,
  isClaudePromptEchoGatedFrame,
  isClaudeResultForOtherTurn,
  isClaudeTaskNotificationOriginResult,
} from "../turnRouting.ts";
import {
  claudeToolUseBlocksFromAssistantMessage,
  parentToolUseIdFromSdkMessage,
} from "../toolResults.ts";
import { isClaudeRootTurnFrame } from "../backgroundTasks.ts";
import type { ClaudeSessionState } from "./state.ts";
import type { ClaudeSessionWakeReports } from "./wakeReports.ts";
import type { ClaudeSessionRetries } from "./retries.ts";
import type { ClaudeSessionSubagents } from "./subagents.ts";
import type { ClaudeSessionTurns } from "./turns.ts";
import type { ClaudeSessionWakes } from "./wakes.ts";
import type { ClaudeSessionSdkMessageFrame } from "./sdkMessageFrame.ts";

/** Routing SDK messages to their turn, and holding frames until their prompt is echoed. */
export const makeClaudeSessionRouting = (
  ctx: ClaudeSessionState
    & ClaudeSessionWakeReports
    & ClaudeSessionRetries
    & ClaudeSessionSubagents
    & ClaudeSessionTurns
    & ClaudeSessionWakes
    & ClaudeSessionSdkMessageFrame,
) => {
  const {
    activeTurn,
    bufferWakeMessage,
    clearWakeReports,
    completeProviderRetry,
    finalizeActiveTurn,
    forkedSkillToolUseIdsByTaskId,
    forkedSkillTranscripts,
    handleSdkMessageFrame,
    heldForkedSkillNotifications,
    markSteersAccepted,
    queryContext,
    takeReleasableSubagentFrames,
  } = ctx;
  const routeSdkMessage = Effect.fnUntraced(function* (input: {
    readonly query: ClaudeAgentSdkQuerySession;
    readonly message: SDKMessage;
  }) {
    if (input.message.type !== "system" || input.message.subtype !== "task_started") {
      for (const message of yield* takeReleasableSubagentFrames(input.message)) {
        yield* handleSdkMessageFrame({ query: input.query, message, replayed: true });
      }
    }
    yield* handleSdkMessageFrame(input);
    for (const message of yield* takeReleasableSubagentFrames(input.message)) {
      yield* handleSdkMessageFrame({ query: input.query, message, replayed: true });
    }
  });
  const handleRoutedSdkMessage = Effect.fnUntraced(function* (input: {
    readonly query: ClaudeAgentSdkQuerySession;
    readonly message: SDKMessage;
  }) {
    const parentToolUseId = Reflect.get(input.message, "parent_tool_use_id");
    // The fork's frames end where the root turn resumes; a system frame (init) can come between.
    const forkFramesDone =
      input.message.type === "result" ||
      (input.message.type !== "system" && isClaudeRootTurnFrame(input.message));
    for (const [toolUseId, notification] of heldForkedSkillNotifications) {
      if (!forkFramesDone) break;
      heldForkedSkillNotifications.delete(toolUseId);
      forkedSkillTranscripts.delete(toolUseId);
      yield* routeSdkMessage({ query: input.query, message: notification });
    }
    if (input.message.type === "system" && input.message.subtype === "task_notification") {
      const forkedSkillToolUseId = forkedSkillToolUseIdsByTaskId.get(input.message.task_id);
      if (
        forkedSkillToolUseId !== undefined &&
        !heldForkedSkillNotifications.has(forkedSkillToolUseId)
      ) {
        // Read the rest of the transcript, including the report, before the fork can settle.
        const transcript = forkedSkillTranscripts.get(forkedSkillToolUseId);
        if (transcript !== undefined) {
          yield* Deferred.succeed(transcript.finish, undefined);
          yield* Fiber.join(transcript.fiber);
        }
        heldForkedSkillNotifications.set(forkedSkillToolUseId, input.message);
        return;
      }
    }
    const uuid = text(field(input.message, "uuid"));
    if (
      typeof parentToolUseId === "string" &&
      uuid !== undefined &&
      forkedSkillTranscripts.get(parentToolUseId)?.shownUuids.has(uuid) === true
    ) {
      return;
    }
    yield* routeSdkMessage(input);
  });
  const heldToolUseIds = (context: ActiveClaudeTurnContext): ReadonlySet<string> =>
    new Set(
      context.heldRootFrames.flatMap((frame) =>
        parentToolUseIdFromSdkMessage(frame) === null
          ? claudeToolUseBlocksFromAssistantMessage(frame).map((toolUse) => toolUse.id)
          : [],
      ),
    );
  const releaseHeldRootFrames = Effect.fnUntraced(function* (
    context: ActiveClaudeTurnContext,
  ) {
    context.promptEcho = "confirmed";
    const liveQuery = yield* Ref.get(queryContext);
    const held = context.heldRootFrames.splice(0);
    if (liveQuery === null) {
      return;
    }
    for (const message of held) {
      yield* handleRoutedSdkMessage({ query: liveQuery.query, message });
    }
  });
  const handleSdkMessage = Effect.fnUntraced(function* (input: {
    readonly query: ClaudeAgentSdkQuerySession;
    readonly message: SDKMessage;
  }) {
    const message = input.message;
    const context = yield* Ref.get(activeTurn);
    const liveQuery = yield* Ref.get(queryContext);
    // The API answering again is recovery; a long text or tool input block emits nothing
    // else. Judged here, in arrival order: held and buffered frames are handled later.
    if (
      context !== null &&
      liveQuery?.query === input.query &&
      message.type === "stream_event" &&
      message.event.type === "message_start"
    ) {
      yield* completeProviderRetry(context, yield* DateTime.now);
    }
    if (
      context !== null &&
      context.pendingSteers.size > 0 &&
      liveQuery?.query === input.query
    ) {
      yield* markSteersAccepted(context, message);
    }
    if (
      context?.promptUuid === null &&
      liveQuery?.query === input.query &&
      isClaudeRootTurnFrame(message)
    ) {
      context.nativeWakeStarted = true;
    }
    if (
      context === null ||
      context.promptUuid === null ||
      context.promptEcho === "confirmed" ||
      liveQuery?.query !== input.query
    ) {
      yield* handleRoutedSdkMessage(input);
      return;
    }
    if (claudeEchoedPromptUuids(message).includes(context.promptUuid)) {
      if (
        liveQuery.promptEchoMode === "unknown" ||
        liveQuery.promptEchoMode === "acknowledged"
      ) {
        liveQuery.promptEchoMode =
          message.type !== "result" && context.gatedFramesBeforeEcho === 0
            ? "early"
            : "result_only";
      }
      yield* releaseHeldRootFrames(context);
      yield* handleRoutedSdkMessage(input);
      return;
    }
    const lifecycle = claudePromptLifecycle(message);
    if (lifecycle?.uuid === context.promptUuid) {
      if (liveQuery.promptEchoMode === "unknown") {
        liveQuery.promptEchoMode = "acknowledged";
      }
      if (lifecycle.state === "started") {
        context.promptStarted = true;
      }
      // Previously recorded prompt uuids complete without starting a turn.
      if (lifecycle.state === "completed" && !context.promptStarted) {
        yield* Effect.logWarning("orchestration-v2.claude-prompt-completed-without-turn", {
          providerTurnId: context.providerTurnId,
          promptUuid: context.promptUuid,
        });
        yield* finalizeActiveTurn({
          context,
          status: "failed",
          completedAt: yield* DateTime.now,
          failure: makeProviderFailure({
            class: "provider_error",
            message: "Claude acknowledged the message but never started a turn for it.",
          }),
        });
        return;
      }
    }
    if (!isClaudePromptEchoGatedFrame(message)) {
      if (
        context.heldRootFrames.length > 0 &&
        claudeFrameToolUseIds(message).some((id) => heldToolUseIds(context).has(id))
      ) {
        context.heldRootFrames.push(message);
        return;
      }
      yield* handleRoutedSdkMessage(input);
      return;
    }
    context.gatedFramesBeforeEcho += 1;
    if (
      message.type === "result" &&
      isClaudeResultForOtherTurn({
        message,
        promptUuid: context.promptUuid,
        steerUuids: context.steerUuids,
        promptEchoMode: liveQuery.promptEchoMode,
      })
    ) {
      const held = context.heldRootFrames.splice(0);
      context.gatedFramesBeforeEcho = 0;
      if (message.num_turns === 0) {
        context.heldRootFrames.push(...held);
        yield* Effect.logDebug("orchestration-v2.claude-result-for-other-turn-dropped", {
          providerTurnId: context.providerTurnId,
          origin: message.origin?.kind,
          uuid: message.uuid,
        });
        return;
      }
      if (liveQuery.promptEchoMode === "early") {
        yield* Effect.logInfo("orchestration-v2.claude-wake-turn-before-prompt", {
          providerTurnId: context.providerTurnId,
          origin: message.origin?.kind,
          heldFrames: held.length,
        });
        for (const frame of [...held, message]) {
          yield* bufferWakeMessage({
            nativeThreadId: liveQuery.nativeThreadId,
            message: frame,
          });
        }
        return;
      }
      // Foreign output already streamed; exclude its result so only the prompt's own echoing result settles the turn.
      if (isClaudeTaskNotificationOriginResult(message)) {
        yield* clearWakeReports(liveQuery.nativeThreadId);
      }
      yield* Effect.logInfo("orchestration-v2.claude-result-for-other-turn", {
        providerTurnId: context.providerTurnId,
        origin: message.origin?.kind,
        num_turns: message.num_turns,
        uuid: message.uuid,
      });
      return;
    }
    if (liveQuery.promptEchoMode !== "early") {
      yield* handleRoutedSdkMessage(input);
      return;
    }
    if (message.type !== "result") {
      context.heldRootFrames.push(message);
      return;
    }
    yield* releaseHeldRootFrames(context);
    yield* handleRoutedSdkMessage(input);
  });
  return {
    routeSdkMessage,
    handleRoutedSdkMessage,
    heldToolUseIds,
    releaseHeldRootFrames,
    handleSdkMessage,
  };
};

export type ClaudeSessionRouting = ReturnType<typeof makeClaudeSessionRouting>;
