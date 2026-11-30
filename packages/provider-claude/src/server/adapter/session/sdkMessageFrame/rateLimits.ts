import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type { SDKRateLimitEvent } from "@anthropic-ai/claude-agent-sdk";
import { claudeRateLimitEventToUpdate } from "../../../usageLimits.ts";
import { CLAUDE_PROVIDER } from "../../constants.ts";
import type { ClaudeLiveQueryContext } from "../../sessionState.ts";
import { claudeUsageLimitResetAt, describeClaudeUsageLimit } from "../../turnResults.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** Rate limit events: reporting usage limits, tracking rejected limits and announcing a reached one. */
export const makeClaudeSdkFrameRateLimits = (ctx: ClaudeSessionSdkMessageFrameContext) => {
  const {
    activeTurn,
    adapterOptions,
    bufferWakeMessage,
    emitProviderEvent,
    idAllocator,
    resolveItemOrdinal,
  } = ctx;
  const applyRateLimitEvent = Effect.fnUntraced(function* (
    liveQuery: ClaudeLiveQueryContext,
    message: SDKRateLimitEvent,
  ) {
    const rateLimitInfo = message.rate_limit_info;
    if (!rateLimitInfo) return;
    const names = adapterOptions.scopedLimitNames
      ? yield* Ref.get(adapterOptions.scopedLimitNames)
      : { overageIncluded: undefined };
    const update = claudeRateLimitEventToUpdate(rateLimitInfo, names);
    const now = yield* DateTime.now;
    if (update && adapterOptions.onUsageLimits) {
      yield* adapterOptions.onUsageLimits({
        ...update,
        checkedAt: DateTime.formatIso(now),
      });
    }
    const context = yield* Ref.get(activeTurn);
    if (context === null) {
      yield* bufferWakeMessage({
        nativeThreadId: liveQuery.nativeThreadId,
        message,
      });
      return;
    }
    const overageAllowed =
      rateLimitInfo.overageStatus === "allowed" ||
      rateLimitInfo.overageStatus === "allowed_warning" ||
      rateLimitInfo.isUsingOverage === true ||
      rateLimitInfo.overageInUse === true;
    const blocked = rateLimitInfo.status === "rejected" && !overageAllowed;
    const limitType = rateLimitInfo.rateLimitType ?? "unknown";
    if (blocked) {
      context.rejectedRateLimitTypes.add(limitType);
      context.rateLimitResetTimes.set(
        limitType,
        claudeUsageLimitResetAt(rateLimitInfo.resetsAt),
      );
    } else if (
      rateLimitInfo.status === "allowed" ||
      rateLimitInfo.status === "allowed_warning" ||
      overageAllowed
    ) {
      context.rejectedRateLimitTypes.delete(limitType);
      context.rateLimitResetTimes.delete(limitType);
    }
    if (blocked) {
      const limitKey = `${limitType}:${rateLimitInfo.resetsAt ?? "unknown"}`;
      if (!context.announcedUsageLimits.has(limitKey)) {
        context.announcedUsageLimits.add(limitKey);
        const nativeItemId = `usage-limit:${context.providerTurnId}:${limitKey}`;
        const notice = describeClaudeUsageLimit(
          rateLimitInfo,
          DateTime.toEpochMillis(now),
          names,
        );
        yield* emitProviderEvent({
          type: "turn_item.updated",
          driver: CLAUDE_PROVIDER,
          turnItem: {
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
              strength: "weak",
            },
            parentItemId: null,
            ordinal: yield* resolveItemOrdinal(context, nativeItemId),
            type: "system_notice",
            status: "completed",
            title: notice,
            message: notice,
            startedAt: now,
            completedAt: now,
            updatedAt: now,
          },
        });
      }
    }
  });
  return { applyRateLimitEvent };
};
