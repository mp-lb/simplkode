import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import type {
  OrchestrationV2ProviderThread,
  OrchestrationV2ProviderTurn,
} from "@mp-lb/simplcode-contracts";
import type { ClaudeAgentSdkQuerySession } from "../queryTypes.ts";
import {
  claudeAutoCompactThreshold,
  type ClaudeMessageUsage,
  claudeProviderTurnTokenUsage,
} from "../tokenUsage.ts";
import { CLAUDE_PROVIDER } from "../constants.ts";
import { normalizeClaudeSessionTitle } from "../threads.ts";
import type { ActiveClaudeTurnContext } from "../sessionState.ts";
import type { ClaudeSessionInput } from "../adapterContext.ts";
import type { ClaudeSessionState } from "./state.ts";

/** Emitting provider events: native metadata, startup phases, context usage, attachment budgets and thread records. */
export const makeClaudeSessionEvents = (ctx: ClaudeSessionInput & ClaudeSessionState) => {
  const {
    activeTurn,
    appliedSessionTitles,
    claudeContextWindow,
    clearedNativeSessions,
    events,
    lastProviderThreadByNativeThread,
    pdfBudgets,
    session,
  } = ctx;
  // Overlays state the adapter owns per native session onto persisted provider metadata.
  const withAdapterNativeMetadata = (
    providerThread: OrchestrationV2ProviderThread,
    nativeThreadId: string,
  ): OrchestrationV2ProviderThread => {
    const budget = pdfBudgets.get(nativeThreadId);
    const hasAppliedTitle = appliedSessionTitles.has(nativeThreadId);
    const recordedTitle = providerThread.nativeMetadata?.title;
    if (budget === undefined && !hasAppliedTitle && recordedTitle === undefined) {
      return providerThread;
    }
    return {
      ...providerThread,
      nativeMetadata: {
        ...providerThread.nativeMetadata,
        ...(budget === undefined
          ? {}
          : {
              claudeAttachmentBudget: {
                bytesUsed: budget.committed.bytes,
                pagesUsed: budget.committed.pages,
              },
            }),
        // A cleared title makes the next turn after a restart retry a rename that failed.
        ...(hasAppliedTitle
          ? { title: normalizeClaudeSessionTitle(appliedSessionTitles.get(nativeThreadId)) }
          : recordedTitle === undefined
            ? {}
            : { title: null }),
      },
    };
  };
  const emitProviderEvent = (event: ProviderAdapter.ProviderAdapterV2Event) => {
    if (event.type === "provider_thread.updated") {
      const nativeThreadId = event.providerThread.nativeThreadRef?.nativeId ?? "";
      event = {
        ...event,
        providerThread: withAdapterNativeMetadata(event.providerThread, nativeThreadId),
      };
      const nativeSessionId = clearedNativeSessions.get(nativeThreadId);
      if (nativeSessionId !== undefined) {
        event = {
          ...event,
          providerThread: {
            ...event.providerThread,
            nativeThreadRef: {
              driver: CLAUDE_PROVIDER,
              nativeId: nativeSessionId,
              strength: "strong",
            },
            nativeConversationHeadRef: null,
          },
        };
      }
    }
    return Queue.offer(events, event).pipe(Effect.asVoid);
  };
  let reportedStartupPhase: string | undefined;
  const reportStartupPhase = Effect.fn("ClaudeAdapterV2.reportStartupPhase")(function* (
    phase: string | undefined,
  ) {
    if (phase === reportedStartupPhase) return;
    reportedStartupPhase = phase;
    yield* emitProviderEvent({
      type: "provider_session.updated",
      driver: CLAUDE_PROVIDER,
      providerSession: {
        ...session,
        ...(phase === undefined ? {} : { startupPhase: phase }),
        updatedAt: yield* DateTime.now,
      },
    });
  });
  const persistAttachmentBudget = Effect.fnUntraced(function* (nativeThreadId: string) {
    const providerThread = (yield* Ref.get(lastProviderThreadByNativeThread)).get(
      nativeThreadId,
    );
    if (providerThread === undefined) return;
    const active = yield* Ref.get(activeTurn);
    yield* emitProviderEvent({
      type: "provider_thread.updated",
      driver: CLAUDE_PROVIDER,
      providerThread: {
        ...providerThread,
        status: active?.nativeThreadId === nativeThreadId ? "active" : providerThread.status,
        updatedAt: yield* DateTime.now,
      },
    });
  });
  // Usage without input is a placeholder, not a context measurement.
  const emitContextUsage = Effect.fnUntraced(function* (
    context: ActiveClaudeTurnContext,
    usage: ClaudeMessageUsage | number,
    requestStarted = false,
  ) {
    const now = yield* DateTime.now;
    // Only message_start marks the request start; an assistant snapshot
    // arrives after generation, so it leaves the cache expiry unknown.
    if (requestStarted && context.streamUsage !== null) context.streamUsage.requestedAt = now;
    const maxTokens = claudeContextWindow(context.input.modelSelection);
    const tokenUsage =
      typeof usage === "number"
        ? {
            usedTokens: usage,
            maxTokens,
            ...claudeAutoCompactThreshold(context.autoCompactWindow, maxTokens),
            updatedAt: DateTime.formatIso(now),
          }
        : claudeProviderTurnTokenUsage(
            usage,
            maxTokens,
            DateTime.formatIso(now),
            context.autoCompactWindow,
            context.streamUsage?.requestedAt,
          );
    if ("inputTokens" in tokenUsage) {
      if (tokenUsage.inputTokens <= 0) return;
      context.compactionTokens = undefined;
    }
    yield* emitProviderEvent({
      type: "provider_turn.updated",
      driver: CLAUDE_PROVIDER,
      threadId: context.input.threadId,
      providerTurn: {
        id: context.providerTurnId,
        providerThreadId: context.input.providerThread.id,
        nodeId: context.input.rootNodeId,
        runAttemptId: context.input.attemptId,
        nativeTurnRef: {
          driver: CLAUDE_PROVIDER,
          nativeId: context.nativeTurnId,
          strength: "strong",
        },
        ordinal: context.providerTurnOrdinal,
        status: "running",
        startedAt: context.startedAt,
        completedAt: null,
        tokenUsage,
        ...(context.executedModel === undefined ? {} : { model: context.executedModel }),
      },
    });
  });
  const rememberProviderThread =
    /* Provider events include streaming deltas; avoid a span for each update. */
    Effect.fnUntraced(function* (providerThread: OrchestrationV2ProviderThread) {
      const nativeThreadId = providerThread.nativeThreadRef?.nativeId;
      if (nativeThreadId === undefined || nativeThreadId === null) {
        return;
      }
      const enriched = withAdapterNativeMetadata(providerThread, nativeThreadId);
      yield* Ref.update(lastProviderThreadByNativeThread, (current) =>
        new Map(current).set(nativeThreadId, enriched),
      );
    });
  // `claude --resume` shows the native title. A failed or timed-out rename forgets the
  // applied title so the next turn, even after a restart, sends it again.
  const applySessionTitle = Effect.fn("ClaudeAdapterV2.applySessionTitle")(function* (
    query: ClaudeAgentSdkQuerySession,
    nativeThreadId: string,
    title: string,
  ) {
    if (appliedSessionTitles.get(nativeThreadId) === title) return;
    const renamed = yield* query
      .renameSession(title)
      .pipe(Effect.timeout("10 seconds"), Effect.isSuccess);
    if (renamed) {
      appliedSessionTitles.set(nativeThreadId, title);
    } else {
      appliedSessionTitles.delete(nativeThreadId);
    }
    const remembered = (yield* Ref.get(lastProviderThreadByNativeThread)).get(nativeThreadId);
    if (remembered !== undefined) {
      yield* rememberProviderThread(remembered);
    }
  });
  const resolveItemOrdinal = (context: ActiveClaudeTurnContext, nativeItemId: string) =>
    Effect.sync(() => {
      const existing = context.itemOrdinals.get(nativeItemId);
      if (existing !== undefined) {
        return existing;
      }
      const ordinal = context.input.providerTurnOrdinal * 100 + context.itemOrdinals.size + 1;
      context.itemOrdinals.set(nativeItemId, ordinal);
      return ordinal;
    });
  const providerTurnPayload = (input: {
    readonly context: ActiveClaudeTurnContext;
    readonly status: OrchestrationV2ProviderTurn["status"];
    readonly completedAt: DateTime.Utc | null;
  }): OrchestrationV2ProviderTurn => ({
    id: input.context.providerTurnId,
    providerThreadId: input.context.input.providerThread.id,
    nodeId: input.context.input.rootNodeId,
    runAttemptId: input.context.input.attemptId,
    nativeTurnRef: {
      driver: CLAUDE_PROVIDER,
      nativeId: input.context.nativeMessageCursor ?? input.context.nativeTurnId,
      strength: "weak",
    },
    ordinal: input.context.providerTurnOrdinal,
    status: input.status,
    startedAt: input.context.startedAt,
    completedAt: input.completedAt,
    ...(input.context.executedModel === undefined
      ? {}
      : { model: input.context.executedModel }),
  });
  return {
    withAdapterNativeMetadata,
    emitProviderEvent,
    reportedStartupPhase,
    reportStartupPhase,
    persistAttachmentBudget,
    emitContextUsage,
    rememberProviderThread,
    applySessionTitle,
    resolveItemOrdinal,
    providerTurnPayload,
  };
};

export type ClaudeSessionEvents = ReturnType<typeof makeClaudeSessionEvents>;
