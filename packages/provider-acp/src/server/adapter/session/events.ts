import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Equal from "effect/Equal";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import type * as EffectAcpSchema from "@mp-lb/simplkode-effect-acp/compat";
import type * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import type {
  ProviderFailure,
  ProviderThread,
  ThreadTokenUsageSnapshot,
} from "@mp-lb/simplkode-contracts";
import { makeProviderRetryTurnItem } from "@mp-lb/simplkode-provider-core/server/failure";
import type { ActiveAcpTurn } from "../sessionState.ts";
import type { ActiveAcpSubagent } from "../subagents.ts";
import type { AcpSessionInput } from "../adapterContext.ts";
import type { AcpSessionIds } from "./ids.ts";
import type { AcpSessionState } from "./state.ts";

/** Emitting provider events: thread state, context usage, item ordinals, retries and notices. */
export const makeAcpSessionEvents = (ctx: AcpSessionInput & AcpSessionIds & AcpSessionState) => {
  const {
    activeSelection,
    activeSessionId,
    activeSessionSetup,
    activeTurn,
    contextUsageBySessionId,
    driver,
    events,
    flavor,
    nativeMetadataBySessionId,
    providerThreadByNativeSessionId,
    providerTurnItemId,
    stoppedRunQuarantine,
  } = ctx;
  const emitProviderEvent = (event: ProviderAdapter.ProviderAdapterEvent) =>
    Queue.offer(events, event).pipe(Effect.asVoid);
  const withModelContextWindow = Effect.fnUntraced(function* (
    sessionId: string,
    usage: ThreadTokenUsageSnapshot,
  ) {
    if (sessionId !== (yield* Ref.get(activeSessionId))) return usage;
    const selection = yield* Ref.get(activeSelection);
    const setup = yield* Ref.get(activeSessionSetup);
    if (selection === null || setup === null) return usage;
    const maxTokens = flavor.getModelContextWindow?.(selection, setup);
    return maxTokens === undefined ? usage : { ...usage, maxTokens };
  });
  const publishProviderThreadState = Effect.fnUntraced(function* (
    sessionId: string,
    context: ActiveAcpTurn | null,
  ) {
    const knownProviderThread = (yield* Ref.get(providerThreadByNativeSessionId)).get(
      sessionId,
    );
    if (knownProviderThread === undefined) return;
    const now = yield* DateTime.now;
    const providerThread: ProviderThread = {
      ...knownProviderThread,
      // The settled turn's snapshot is still cached as active; no turn runs now.
      ...(context === null && knownProviderThread.status === "active"
        ? { status: "idle" as const }
        : {}),
      contextUsage:
        (yield* Ref.get(contextUsageBySessionId)).get(sessionId) ??
        knownProviderThread.contextUsage ??
        null,
      nativeMetadata:
        (yield* Ref.get(nativeMetadataBySessionId)).get(sessionId) ??
        knownProviderThread.nativeMetadata ??
        null,
      updatedAt: now,
    };
    yield* Ref.update(providerThreadByNativeSessionId, (current) =>
      new Map(current).set(sessionId, providerThread),
    );
    yield* emitProviderEvent({
      type: "provider_thread.updated",
      driver,
      providerThread,
      // Agents like Kimi report usage after the prompt settles, when no run receives it.
      ...(context === null ? { sessionScoped: true } : {}),
    });
  });
  // Replayed history only records the snapshot; `ensureThread` publishes it.
  const projectExtractedContextUsage = Effect.fnUntraced(function* (
    notification: EffectAcpSchema.SessionNotification,
    live: boolean,
  ) {
    if (notification.update.sessionUpdate === "usage_update") return;
    const reportedUsage = flavor.extractContextUsage?.(notification);
    if (reportedUsage === undefined) return;
    const previous = (yield* Ref.get(contextUsageBySessionId)).get(notification.sessionId);
    const usage = yield* withModelContextWindow(notification.sessionId, {
      ...previous,
      ...reportedUsage,
    });
    if (previous !== undefined && Equal.equals(previous, usage)) return;
    yield* Ref.update(contextUsageBySessionId, (current) =>
      new Map(current).set(notification.sessionId, usage),
    );
    const context = yield* Ref.get(activeTurn);
    if (context?.nativeThreadId === notification.sessionId) context.contextUsage = usage;
    if (live) yield* publishProviderThreadState(notification.sessionId, context);
  });

  const resolveItemOrdinal = (context: ActiveAcpTurn, nativeItemId: string) =>
    Effect.sync(() => {
      const existing = context.itemOrdinals.get(nativeItemId);
      if (existing !== undefined) return existing;
      const ordinal = context.input.providerTurnOrdinal * 100 + context.itemOrdinals.size + 1;
      context.itemOrdinals.set(nativeItemId, ordinal);
      return ordinal;
    });

  const resolveSubagentChildOrdinal = (subagent: ActiveAcpSubagent, nativeItemId: string) => {
    const existing = subagent.childItemOrdinals.get(nativeItemId);
    if (existing !== undefined) return existing;
    const ordinal = subagent.nextChildOrdinal++;
    subagent.childItemOrdinals.set(nativeItemId, ordinal);
    return ordinal;
  };

  const emitProviderRetry = Effect.fnUntraced(function* (
    context: ActiveAcpTurn,
    status: "running" | "completed" | "interrupted" | "cancelled",
  ) {
    const state = context.providerRetry;
    if (state === undefined) return;
    yield* emitProviderEvent({
      type: "turn_item.updated",
      driver,
      turnItem: makeProviderRetryTurnItem({
        driver,
        threadId: context.input.threadId,
        runId: context.input.runId,
        nodeId: context.input.rootNodeId,
        providerThreadId: context.input.providerThread.id,
        providerTurnId: context.providerTurnId,
        ...state,
        status,
        updatedAt: yield* DateTime.now,
      }),
    });
    if (status !== "running") context.providerRetry = undefined;
  });

  const reportProviderRetry = Effect.fnUntraced(function* (notice: {
    readonly sessionId: string;
    readonly failure: ProviderFailure;
  }) {
    const context = yield* Ref.get(activeTurn);
    if (
      context === null ||
      context.finalized ||
      context.interrupted ||
      context.nativeThreadId !== notice.sessionId ||
      (yield* Ref.get(stoppedRunQuarantine))
    )
      return;
    const previous = context.providerRetry;
    context.providerRetry = {
      failure: notice.failure,
      retry: {
        attempt: (previous?.retry.attempt ?? 0) + 1,
        maxAttempts: null,
        retryDelayMs: null,
      },
      startedAt: previous?.startedAt ?? (yield* DateTime.now),
      itemOrdinal:
        previous?.itemOrdinal ??
        (yield* resolveItemOrdinal(context, `terminal-failure:${context.providerTurnId}`)),
    };
    yield* emitProviderRetry(context, "running");
  });

  /**
   * Notices have no id; each is its own item, numbered by the turn's item count.
   * A notice is not conversation content, so an open message keeps streaming across it.
   */
  const emitNotice = Effect.fnUntraced(function* (
    context: ActiveAcpTurn,
    notice: {
      readonly severity: string;
      readonly title: string;
      readonly description?: string;
    },
  ) {
    const nativeItemId = `${context.nativeTurnId}:notice:${context.itemOrdinals.size}`;
    const now = yield* DateTime.now;
    yield* emitProviderEvent({
      type: "turn_item.updated",
      driver,
      turnItem: {
        id: providerTurnItemId(nativeItemId),
        threadId: context.input.threadId,
        runId: context.input.runId,
        nodeId: context.input.rootNodeId,
        providerThreadId: context.input.providerThread.id,
        providerTurnId: context.providerTurnId,
        nativeItemRef: { driver, nativeId: nativeItemId, strength: "weak" },
        parentItemId: null,
        ordinal: yield* resolveItemOrdinal(context, nativeItemId),
        type: "system_notice",
        status: "completed",
        // Severity is an open set; an unknown value gets the plain presentation.
        level:
          notice.severity === "warning" || notice.severity === "error"
            ? notice.severity
            : "info",
        title: notice.title,
        message:
          notice.description === undefined
            ? notice.title
            : `${notice.title}\n\n${notice.description}`,
        startedAt: now,
        completedAt: now,
        updatedAt: now,
      },
    });
  });
  return {
    emitProviderEvent,
    withModelContextWindow,
    publishProviderThreadState,
    projectExtractedContextUsage,
    resolveItemOrdinal,
    resolveSubagentChildOrdinal,
    emitProviderRetry,
    reportProviderRetry,
    emitNotice,
  };
};

export type AcpSessionEvents = ReturnType<typeof makeAcpSessionEvents>;
