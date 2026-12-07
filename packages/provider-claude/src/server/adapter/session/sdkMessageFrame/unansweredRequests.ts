import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Ref from "effect/Ref";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { PROVIDER_RETRY_BUDGET_MS } from "@mp-lb/simplkode-provider-core/server/failure";
import type { ClaudeAgentSdkQuerySession } from "../../queryTypes.ts";
import type { ActiveClaudeTurnContext, ClaudeLiveQueryContext } from "../../sessionState.ts";
import { claudePromptLifecycle } from "../../turnRouting.ts";
import { claudeToolResultBlocksFromUserMessage } from "../../toolResults.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** Watching the active turn's API request: held notices, the connecting phase and the unanswered request watch. */
export const makeClaudeSdkFrameUnansweredRequests = (
  ctx: ClaudeSessionSdkMessageFrameContext,
) => {
  const {
    activeTurn,
    clearUnansweredRequestWatch,
    connectingTurnCell,
    failUnansweredRequest,
    heldTurnNotificationsByNativeThread,
    reportStartupPhase,
    requestedQueries,
    sessionScope,
  } = ctx;
  const trackUnansweredRequest = Effect.fnUntraced(function* (input: {
    readonly query: ClaudeAgentSdkQuerySession;
    readonly liveQuery: ClaudeLiveQueryContext;
    readonly context: ActiveClaudeTurnContext;
    readonly message: SDKMessage;
  }) {
    const { liveQuery, context, message } = input;
    if (context === (yield* Ref.get(activeTurn))) {
      // The next tool round's request carries every notice held so far.
      if (
        message.type === "user" &&
        message.parent_tool_use_id == null &&
        claudeToolResultBlocksFromUserMessage(message).length > 0 &&
        heldTurnNotificationsByNativeThread.get(liveQuery.nativeThreadId)?.turn === context
      ) {
        heldTurnNotificationsByNativeThread.delete(liveQuery.nativeThreadId);
      }
      const lifecycle = claudePromptLifecycle(message);
      if (
        (message.type === "system" &&
          message.subtype === "status" &&
          message.status === "requesting") ||
        (lifecycle?.state === "started" && lifecycle.uuid === context.promptUuid)
      ) {
        if (
          message.type === "system" &&
          message.subtype === "status" &&
          !requestedQueries.has(input.query)
        ) {
          requestedQueries.add(input.query);
          connectingTurnCell.value = context;
          yield* reportStartupPhase("connecting");
        }
        const since = yield* DateTime.now;
        context.unansweredRequestSince = since;
        const previousWatch = context.unansweredRequestWatch;
        // Only the wait is interruptible: a fired failure runs on its own fiber.
        context.unansweredRequestWatch = yield* Effect.sleep(PROVIDER_RETRY_BUDGET_MS).pipe(
          Effect.andThen(
            failUnansweredRequest(context, since).pipe(Effect.forkIn(sessionScope)),
          ),
          Effect.forkIn(sessionScope),
        );
        if (previousWatch !== undefined) yield* Fiber.interrupt(previousWatch);
        // A turn that settled meanwhile already cleared its watch, so drop the new one too.
        if ((yield* Ref.get(activeTurn)) !== context) {
          yield* clearUnansweredRequestWatch(context);
        }
      } else if (
        // Background tasks from earlier turns keep streaming while the root request hangs.
        // Only the root starts depth-1 tasks, so such a start (a forked skill) is this turn's.
        Reflect.get(message, "parent_tool_use_id") == null &&
        !(
          message.type === "system" &&
          message.subtype.startsWith("task_") &&
          !(message.subtype === "task_started" && (message.spawn_depth ?? 1) <= 1)
        )
      ) {
        context.unansweredRequestSince = undefined;
        yield* clearUnansweredRequestWatch(context);
        if (connectingTurnCell.value === context) {
          connectingTurnCell.value = undefined;
          yield* reportStartupPhase(undefined);
        }
      }
    }
  });
  return { trackUnansweredRequest };
};
