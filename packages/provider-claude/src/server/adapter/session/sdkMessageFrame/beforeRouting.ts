import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import type { ClaudeLiveQueryContext } from "../../sessionState.ts";
import { isClaudeNonSubagentTask } from "../../backgroundTasks.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** What every frame records before it is routed to a turn: Monitors, scheduled wakeups and nested subagents. */
export const makeClaudeSdkFrameBeforeRouting = (ctx: ClaudeSessionSdkMessageFrameContext) => {
  const { nestedSubagentTaskIds, trackClaudeMonitorCalls, trackClaudeScheduledWakeup } = ctx;
  const trackFrameBeforeRouting = Effect.fnUntraced(function* (
    liveQuery: ClaudeLiveQueryContext,
    message: SDKMessage,
  ) {
    // Track before routing: idle-wake Monitors report tasks before replaying their tool calls.
    yield* trackClaudeMonitorCalls(message);
    yield* trackClaudeScheduledWakeup(liveQuery.nativeThreadId, message);
    // Update before routing because the idle wake gate reads this.
    if (
      message.type === "system" &&
      message.subtype === "task_started" &&
      !isClaudeNonSubagentTask(message) &&
      (message.spawn_depth ?? 1) > 1
    ) {
      yield* Ref.update(nestedSubagentTaskIds, (current) =>
        current.has(message.task_id) ? current : new Set(current).add(message.task_id),
      );
    }
  });
  return { trackFrameBeforeRouting };
};
