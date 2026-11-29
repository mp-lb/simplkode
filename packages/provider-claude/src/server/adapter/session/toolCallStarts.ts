import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import type { ActiveClaudeTurnContext } from "../sessionState.ts";
import { type ClaudeToolPresentation, NO_CLAUDE_NATIVE_TOOL_OUTPUT } from "../toolResults.ts";
import type { ClaudeNativeToolInput } from "../tools.ts";
import type { ClaudeSessionEvents } from "./events.ts";
import type { ClaudeSessionToolCalls } from "./toolCalls.ts";
import type { ClaudeSessionSubagentTranscripts } from "./subagentTranscripts.ts";
import type { ClaudeSessionSubagents } from "./subagents.ts";

/** Starting a frame's tool calls, including the calls that launch subagents. */
export const makeClaudeSessionToolCallStarts = (
  ctx: ClaudeSessionEvents
    & ClaudeSessionToolCalls
    & ClaudeSessionSubagentTranscripts
    & ClaudeSessionSubagents,
) => {
  const {
    buildToolCallArtifacts,
    emitToolCallArtifacts,
    findToolCall,
    resolveItemOrdinal,
    resolveSubagentByToolUseId,
    startSubagentToolCall,
    startToolCall,
    subagentProjectionTarget,
    toolCallsFor,
  } = ctx;
  const ensureToolCallStarted = Effect.fnUntraced(function* (input: {
    readonly context: ActiveClaudeTurnContext;
    readonly nativeItemId: string;
    readonly toolName: string;
    readonly toolInput: ClaudeNativeToolInput;
    readonly parentToolUseId: string | null;
    readonly presentation?: ClaudeToolPresentation | undefined;
  }) {
    const existing = findToolCall(input.context, input.nativeItemId);
    if (existing !== undefined) {
      // Permission callbacks can start calls before assistant frames provide their display name and icon.
      if (input.presentation === undefined || existing.presentation !== undefined) {
        return existing;
      }
      const presented = { ...existing, presentation: input.presentation };
      toolCallsFor(input.context, presented).set(input.nativeItemId, presented);
      const updatedAt = yield* DateTime.now;
      yield* emitToolCallArtifacts(
        buildToolCallArtifacts({
          context: input.context,
          nativeItemId: presented.nativeItemId,
          toolName: presented.toolName,
          classification: presented.classification,
          toolInput: presented.input,
          threadId: presented.threadId,
          runId: presented.runId,
          rootNodeId: presented.rootNodeId,
          parentNodeId: presented.parentNodeId,
          ordinal: presented.ordinal,
          output: NO_CLAUDE_NATIVE_TOOL_OUTPUT,
          status: "running",
          startedAt: presented.startedAt,
          updatedAt,
          presentation: input.presentation,
        }),
      );
      return presented;
    }
    const subagent =
      input.parentToolUseId === null
        ? undefined
        : yield* resolveSubagentByToolUseId(input.context, input.parentToolUseId);
    const call = {
      nativeItemId: input.nativeItemId,
      toolName: input.toolName,
      toolInput: input.toolInput,
      presentation: input.presentation,
      startedAt: yield* DateTime.now,
    };
    if (subagent !== undefined) {
      return yield* startSubagentToolCall(subagentProjectionTarget(subagent), call);
    }
    return yield* startToolCall({
      ...call,
      context: input.context,
      threadId: input.context.input.threadId,
      runId: input.context.input.runId,
      rootNodeId: input.context.input.rootNodeId,
      ordinal: yield* resolveItemOrdinal(input.context, input.nativeItemId),
      registry: input.context.toolCalls,
    });
  });
  return { ensureToolCallStarted };
};

export type ClaudeSessionToolCallStarts = ReturnType<typeof makeClaudeSessionToolCallStarts>;
