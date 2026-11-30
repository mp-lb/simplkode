import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import {
  PENDING_CLAUDE_SUBAGENT_CAP,
  PENDING_CLAUDE_SUBAGENT_FRAME_CAP,
} from "../../subagents.ts";
import { parentToolUseIdFromSdkMessage } from "../../toolResults.ts";
import type { ActiveClaudeTurnContext } from "../../sessionState.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** Holding a subagent's frames until its task starts. */
export const makeClaudeSdkFramePendingSubagentFrames = (
  ctx: ClaudeSessionSdkMessageFrameContext,
) => {
  const { pendingSubagentFramesByToolUseId, resolveSubagentByToolUseId } = ctx;
  /** Returns true when the frame was held (or dropped) for a subagent that has not started. */
  const holdPendingSubagentFrame = Effect.fnUntraced(function* (
    context: ActiveClaudeTurnContext,
    message: SDKMessage,
  ) {
    const frameParentToolUseId = parentToolUseIdFromSdkMessage(message);
    if (
      frameParentToolUseId !== null &&
      (yield* resolveSubagentByToolUseId(context, frameParentToolUseId)) === undefined
    ) {
      const droppedToolUseId = yield* Ref.modify(
        pendingSubagentFramesByToolUseId,
        (current) => {
          const frames = current.get(frameParentToolUseId) ?? [];
          if (frames.length >= PENDING_CLAUDE_SUBAGENT_FRAME_CAP) {
            return [frameParentToolUseId, current] as const;
          }
          const next = new Map(current).set(frameParentToolUseId, [...frames, message]);
          const oldest = next.keys().next();
          if (next.size > PENDING_CLAUDE_SUBAGENT_CAP && !oldest.done) {
            next.delete(oldest.value);
            return [oldest.value, next] as const;
          }
          return [null, next] as const;
        },
      );
      if (droppedToolUseId !== null) {
        yield* Effect.logWarning("provider.claude-subagent-frames-dropped", {
          providerTurnId: context.providerTurnId,
          parentToolUseId: droppedToolUseId,
        });
      }
      return true;
    }
    return false;
  });
  return { holdPendingSubagentFrame };
};
