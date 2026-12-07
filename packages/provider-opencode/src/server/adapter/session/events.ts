import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as OpenCodeRuntime from "../../OpenCodeRuntime.ts";
import type * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import type { ProviderSession, ProviderThread, ProviderTurn } from "@mp-lb/simplkode-contracts";
import { OPENCODE_PROVIDER } from "../constants.ts";
import type { ActiveOpenCodeTurn, OpenCodeThreadState } from "../sessionState.ts";
import { makeOpenCodeProtocolLogger, sdkResponseForRawLog } from "../protocolLog.ts";
import { unwrapData } from "../errors.ts";
import { providerRef } from "../threads.ts";
import { openCodeContextUsage } from "../tokenUsage.ts";
import type { OpenCodeSessionInput } from "../adapterContext.ts";
import type { OpenCodeSessionConnection } from "./connection.ts";
import type { OpenCodeSessionState } from "./state.ts";

/** Emitting provider events, logging the protocol and calling the SDK. */
export const makeOpenCodeSessionEvents = (
  ctx: OpenCodeSessionInput & OpenCodeSessionConnection & OpenCodeSessionState,
) => {
  const { client, events, idAllocator, input, options, sessionEntityCell, variantCache } = ctx;
  const emitProviderEvent = (event: ProviderAdapter.ProviderAdapterEvent) =>
    Queue.offer(events, event).pipe(Effect.asVoid);

  const logProtocolEvent = makeOpenCodeProtocolLogger({
    nativeEventLogger: options.nativeEventLogger,
    idAllocator,
    providerInstanceId: options.instanceId,
    providerSessionId: input.providerSessionId,
    threadId: input.threadId,
  });

  const sdkCall = <A>(
    method: string,
    payload: unknown,
    call: (signal: AbortSignal) => Promise<A>,
  ): Effect.Effect<A, OpenCodeRuntime.OpenCodeRuntimeError> =>
    logProtocolEvent({
      direction: "outgoing",
      messageKind: "request",
      method,
      payload,
    }).pipe(
      Effect.andThen(OpenCodeRuntime.runOpenCodeSdk(method, call)),
      Effect.tap((response) =>
        logProtocolEvent({
          direction: "incoming",
          messageKind: "response",
          method,
          payload: sdkResponseForRawLog(response),
        }),
      ),
    );

  const updateProviderSession =
    /* Provider events include streaming deltas; avoid a span for each update. */
    Effect.fnUntraced(function* (
      status: ProviderSession["status"],
      lastError: string | null = sessionEntityCell.value.lastError,
    ) {
      const updatedAt = yield* DateTime.now;
      sessionEntityCell.value = { ...sessionEntityCell.value, status, lastError, updatedAt };
      yield* emitProviderEvent({
        type: "provider_session.updated",
        driver: OPENCODE_PROVIDER,
        providerSession: sessionEntityCell.value,
      });
    });

  const updateProviderThread =
    /* Provider events include streaming deltas; avoid a span for each update. */
    Effect.fnUntraced(function* (
      state: OpenCodeThreadState,
      patch: Partial<ProviderThread>,
    ) {
      const updatedAt = yield* DateTime.now;
      state.providerThread = { ...state.providerThread, ...patch, updatedAt };
      yield* emitProviderEvent({
        type: "provider_thread.updated",
        driver: OPENCODE_PROVIDER,
        providerThread: state.providerThread,
      });
    });

  const itemOrdinal = (turn: ActiveOpenCodeTurn, nativeItemId: string): number => {
    const existing = turn.itemOrdinals.get(nativeItemId);
    if (existing !== undefined) return existing;
    const ordinal = turn.nextItemOrdinal++;
    turn.itemOrdinals.set(nativeItemId, ordinal);
    return ordinal;
  };

  const emitProviderTurn = (
    state: OpenCodeThreadState,
    turn: ActiveOpenCodeTurn,
    status: ProviderTurn["status"],
    completedAt: DateTime.Utc | null,
    promptDropped = false,
  ) => {
    const providerTurn: ProviderTurn = {
      ...turn.providerTurn,
      nativeTurnRef:
        turn.nativeUserMessageId === null
          ? turn.providerTurn.nativeTurnRef
          : providerRef(turn.nativeUserMessageId, "weak"),
      status,
      completedAt,
      ...(promptDropped ? { promptDropped: true } : {}),
      ...(completedAt === null
        ? {}
        : {
            turnTokenUsage:
              turn.usage.partIds.size === 0
                ? {
                    usageScope: "main_agent" as const,
                    usageStatus: "unavailable" as const,
                    hasSubagents: turn.usage.hasSubagents,
                  }
                : {
                    usageScope: "main_agent" as const,
                    usageStatus:
                      status === "completed" &&
                      turn.usage.complete &&
                      turn.usage.unresolvedStepsByMessageId.size === 0
                        ? ("complete" as const)
                        : ("partial" as const),
                    inputTokens: turn.usage.inputTokens,
                    cachedInputTokens: turn.usage.cachedInputTokens,
                    cacheCreationTokens: turn.usage.cacheCreationTokens,
                    outputTokens: turn.usage.outputTokens,
                    reasoningTokens: turn.usage.reasoningTokens,
                    hasSubagents: turn.usage.hasSubagents,
                  },
            ...openCodeContextUsage(
              turn.usage.lastStep,
              variantCache.get(turn.modelSelection.model.trim())?.contextWindow,
              completedAt,
            ),
          }),
    };
    Object.assign(turn.providerTurn, providerTurn);
    state.providerTurns.set(String(providerTurn.id), providerTurn);
    return emitProviderEvent({
      type: "provider_turn.updated",
      driver: OPENCODE_PROVIDER,
      threadId: turn.threadId,
      providerTurn,
    });
  };

  // A child turn's ordinal never exceeds its user message's position in the session, and that
  // position survives restarts, so it stays above every ordinal allocated before.
  const storedUserMessagePosition = Effect.fnUntraced(function* (
    childSessionId: string,
    messageId: string,
  ) {
    const response = yield* sdkCall("session.messages", { sessionID: childSessionId }, () =>
      client.session.messages({ sessionID: childSessionId }),
    );
    const userMessageIds = unwrapData("session.messages", response).flatMap((entry) =>
      entry.info.role === "user" ? [entry.info.id] : [],
    );
    const index = userMessageIds.indexOf(messageId);
    return (index === -1 ? userMessageIds.length : index) + 1;
  });
  return {
    emitProviderEvent,
    logProtocolEvent,
    sdkCall,
    updateProviderSession,
    updateProviderThread,
    itemOrdinal,
    emitProviderTurn,
    storedUserMessagePosition,
  };
};

export type OpenCodeSessionEvents = ReturnType<typeof makeOpenCodeSessionEvents>;
