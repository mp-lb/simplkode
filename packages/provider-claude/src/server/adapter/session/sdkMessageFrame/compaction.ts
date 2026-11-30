import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type {
  SDKCompactBoundaryMessage,
  SDKMessage,
  SDKStatusMessage,
} from "@anthropic-ai/claude-agent-sdk";
import type { TurnItem } from "@mp-lb/simplcode-contracts";
import { CLAUDE_PROVIDER } from "../../constants.ts";
import type { ActiveClaudeTurnContext } from "../../sessionState.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** Context compaction: its item, its outcome, the attachment budget it frees and the context usage it resets. */
export const makeClaudeSdkFrameCompaction = (ctx: ClaudeSessionSdkMessageFrameContext) => {
  const {
    emitContextUsage,
    emitProviderEvent,
    idAllocator,
    interruptedTurns,
    pdfBudgets,
    persistAttachmentBudget,
    resolveItemOrdinal,
  } = ctx;
  const applyCompactionStatus = Effect.fnUntraced(function* (
    context: ActiveClaudeTurnContext,
    message: SDKMessage,
  ) {
    if (
      message.type === "system" &&
      message.subtype === "status" &&
      (message.compact_result !== undefined ||
        (message.status === null && message.permissionMode === undefined))
    ) {
      // The CLI reports a compaction it aborted for our interrupt as failed.
      const failed =
        message.compact_result === "failed" &&
        !(yield* Ref.get(interruptedTurns)).has(context.providerTurnId);
      if (message.compact_result !== undefined) {
        context.compactionFailure = failed ? { message: message.compact_error } : null;
      }
      if (context.compaction?.status === "running") {
        const now = yield* DateTime.now;
        context.compaction = {
          ...context.compaction,
          status:
            message.compact_result === "success"
              ? "completed"
              : failed
                ? "failed"
                : "interrupted",
          title:
            message.compact_result === "success"
              ? "Context compacted"
              : failed
                ? "Context compaction failed"
                : "Context compaction stopped",
          ...(failed && message.compact_error ? { summary: message.compact_error } : {}),
          completedAt: now,
          updatedAt: now,
        };
        yield* emitProviderEvent({
          type: "turn_item.updated",
          driver: CLAUDE_PROVIDER,
          turnItem: context.compaction,
        });
        if (message.compact_result !== "success") {
          context.compaction = null;
          const budget = pdfBudgets.get(context.nativeThreadId);
          if (budget !== undefined) budget.compacting = null;
        }
      }
    }
  });
  const resetConversation = Effect.fnUntraced(function* (context: ActiveClaudeTurnContext) {
    if (context.streamUsage !== null) context.streamUsage.usage = null;
    context.compactionTokens = 0;
    yield* emitContextUsage(context, 0);
  });
  const applyCompactionBoundary = Effect.fnUntraced(function* (
    context: ActiveClaudeTurnContext,
    message: SDKCompactBoundaryMessage | SDKStatusMessage,
  ) {
    if (message.subtype === "status" && context.compaction?.status === "running") return;
    const now = yield* DateTime.now;
    const nativeItemId = message.uuid;
    const compaction =
      (message.subtype === "compact_boundary" ? context.compaction : null) ??
      ({
        id: idAllocator.derive.turnItemFromProviderItem({
          driver: CLAUDE_PROVIDER,
          nativeItemId,
        }),
        threadId: context.input.threadId,
        runId: context.input.runId,
        nodeId: context.input.rootNodeId,
        providerThreadId: context.input.providerThread.id,
        providerTurnId: context.providerTurnId,
        nativeItemRef: {
          driver: CLAUDE_PROVIDER,
          nativeId: nativeItemId,
          strength: "strong",
        },
        parentItemId: null,
        ordinal: yield* resolveItemOrdinal(context, nativeItemId),
        type: "compaction",
        driver: CLAUDE_PROVIDER,
        status: "running",
        title: "Compacting context",
        startedAt: now,
        completedAt: null,
        updatedAt: now,
      } satisfies TurnItem);
    if (message.subtype === "status") {
      const budget = pdfBudgets.get(context.nativeThreadId);
      // Offers made while compaction runs are outside the history it
      // removes. Pending reservations must survive its boundary too.
      if (budget !== undefined) budget.compacting = { ...budget.committed };
      context.compaction = compaction;
      yield* emitProviderEvent({
        type: "turn_item.updated",
        driver: CLAUDE_PROVIDER,
        turnItem: compaction,
      });
      return;
    }
    const budget = pdfBudgets.get(context.nativeThreadId);
    if (budget !== undefined) {
      // Aggregate persisted usage cannot identify attachments in a
      // preserved segment. Retain it conservatively on partial compacts.
      if (
        message.compact_metadata.preserved_segment === undefined &&
        message.compact_metadata.preserved_messages === undefined
      ) {
        const compacted = budget.compacting ?? { ...budget.committed };
        budget.committed.pages -= compacted.pages;
        budget.committed.bytes -= compacted.bytes;
      }
      budget.compacting = null;
      yield* persistAttachmentBudget(context.nativeThreadId);
    }
    if (context.streamUsage !== null) context.streamUsage.usage = null;
    const postTokens = message.compact_metadata.post_tokens;
    const afterTokenCount =
      typeof postTokens === "number" && Number.isFinite(postTokens) && postTokens > 0
        ? Math.round(postTokens)
        : undefined;
    context.compactionTokens = afterTokenCount;
    if (afterTokenCount !== undefined) yield* emitContextUsage(context, afterTokenCount);
    yield* emitProviderEvent({
      type: "turn_item.updated",
      driver: CLAUDE_PROVIDER,
      turnItem: {
        ...compaction,
        status: "completed",
        title: "Context compacted",
        completedAt: compaction.completedAt ?? now,
        updatedAt: now,
        ...(message.compact_metadata.pre_tokens === undefined
          ? {}
          : { beforeTokenCount: message.compact_metadata.pre_tokens }),
        ...(afterTokenCount === undefined ? {} : { afterTokenCount }),
      },
    });
    context.compaction = null;
  });
  return { applyCompactionStatus, applyCompactionBoundary, resetConversation };
};
