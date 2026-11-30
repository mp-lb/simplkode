import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type { SDKResultMessage } from "@anthropic-ai/claude-agent-sdk";
import { addClaudeLedgerUsage } from "../../../ClaudeTurnTokenUsage.ts";
import type { ActiveClaudeTurnContext, ClaudeLiveQueryContext } from "../../sessionState.ts";
import {
  claudeEchoedPromptUuids,
  isClaudeActiveSteeringAbortResult,
  isClaudeProviderContinuationTurn,
} from "../../turnRouting.ts";
import { makeClaudeSdkFrameResultOutcomes } from "./resultOutcomes.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** A turn's result: absorbing a steer's aborted segment, holding for a steer, or finishing the turn. */
export const makeClaudeSdkFrameResults = (ctx: ClaudeSessionSdkMessageFrameContext) => {
  const {
    absorbHeldResult,
    activeTurn,
    announceMcpSignIns,
    cutOffStreamedText,
    emitContextUsage,
    finalizeActiveTurn,
    interruptedTurns,
    markAbsorbedWake,
    publishAssistantArtifacts,
    resultLedgerUsage,
    resultsReportingNewContextWindow,
    sessionSubagentsByTaskId,
    steeredTurns,
    transcriptModel,
    updateClaudeSubagentNode,
  } = ctx;
  const { resolveResultOutcome } = makeClaudeSdkFrameResultOutcomes(ctx);
  /** A steer aborted this native turn: keep its usage and cut-off reply for the turn that answers it. */
  const absorbSteeringAbortResult = Effect.fnUntraced(function* (
    context: ActiveClaudeTurnContext,
    message: SDKResultMessage,
    completedAt: DateTime.Utc,
  ) {
    const cutOffReply = context.assistant.lastReply;
    context.assistant.lastReply = null;
    if (message.terminal_reason === "aborted_streaming") {
      yield* cutOffStreamedText(context);
    }
    if (message.terminal_reason === "aborted_streaming" && cutOffReply !== null) {
      yield* publishAssistantArtifacts({
        context,
        ...cutOffReply,
        status: "interrupted",
        completedAt,
      });
    }
    context.steeredSegmentUsage.push(message.usage);
    context.steeredLedgerUsage = addClaudeLedgerUsage(
      context.steeredLedgerUsage,
      resultLedgerUsage.get(message),
    );
  });
  const settleSubagentTranscriptModels = Effect.fnUntraced(function* (
    liveQuery: ClaudeLiveQueryContext,
    context: ActiveClaudeTurnContext,
  ) {
    for (const taskId of context.subagentsByTaskId.keys()) {
      const model = yield* transcriptModel(context, liveQuery.nativeThreadId, taskId);
      const status = (yield* Ref.get(sessionSubagentsByTaskId)).get(taskId)?.task.status;
      if (
        model !== undefined &&
        (status === "completed" || status === "failed" || status === "cancelled")
      ) {
        yield* updateClaudeSubagentNode({ context, taskId, model, status });
      }
    }
  });
  const holdResultForSteer = Effect.fnUntraced(function* (
    context: ActiveClaudeTurnContext,
    message: SDKResultMessage,
    completedAt: DateTime.Utc,
  ) {
    context.heldResult = message;
    // Claude ended its native turn on this reply; the run continues only for the steer.
    const answer = context.assistant.lastReply;
    if (answer !== null) {
      yield* publishAssistantArtifacts({
        context,
        ...answer,
        createdAt: answer.startedAt,
        status: "completed",
        completedAt,
        finalAnswer: true,
      });
    }
  });
  const applyResult = Effect.fnUntraced(function* (
    liveQuery: ClaudeLiveQueryContext,
    context: ActiveClaudeTurnContext,
    message: SDKResultMessage,
  ) {
    if (context === (yield* Ref.get(activeTurn))) {
      yield* announceMcpSignIns(liveQuery, context);
    }
    const contextUsage = context.streamUsage?.usage ?? context.compactionTokens;
    if (resultsReportingNewContextWindow.has(message) && contextUsage !== undefined) {
      yield* emitContextUsage(context, contextUsage);
    }
    const completedAt = yield* DateTime.now;
    const interrupted = (yield* Ref.get(interruptedTurns)).has(context.providerTurnId);
    const wasSteered = (yield* Ref.get(steeredTurns)).has(context.providerTurnId);
    absorbHeldResult(context);
    if (!interrupted && wasSteered && isClaudeActiveSteeringAbortResult(message)) {
      yield* absorbSteeringAbortResult(context, message, completedAt);
      return;
    }
    yield* Ref.update(steeredTurns, (current) => {
      const next = new Set(current);
      next.delete(context.providerTurnId);
      return next;
    });
    yield* settleSubagentTranscriptModels(liveQuery, context);
    if (!isClaudeProviderContinuationTurn(context.input)) {
      yield* markAbsorbedWake(liveQuery.nativeThreadId);
    }
    const { status, terminalFailure } = yield* resolveResultOutcome({
      liveQuery,
      context,
      message,
      completedAt,
      interrupted,
    });
    // Claude answers a steer it has not read yet as the next native turn, which echoes
    // the steer. A result without echoes cannot prove that turn will come.
    if (
      status === "completed" &&
      terminalFailure === null &&
      context.pendingSteers.size > 0 &&
      claudeEchoedPromptUuids(message).length > 0
    ) {
      yield* holdResultForSteer(context, message, completedAt);
      return;
    }
    yield* finalizeActiveTurn({
      context,
      status,
      completedAt,
      result: message,
      ...(terminalFailure === null ? {} : { failure: terminalFailure }),
    });
  });
  return { applyResult };
};
