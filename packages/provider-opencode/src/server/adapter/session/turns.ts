import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as OpenCodeRuntime from "../../OpenCodeRuntime.ts";
import type { ProviderFailure } from "@mp-lb/simplkode-contracts";
import { makeProviderFailure } from "@mp-lb/simplkode-provider-core/server/failure";
import { OPENCODE_PROVIDER } from "../constants.ts";
import type {
  ActiveOpenCodeTurn,
  OpenCodeThreadState,
  TerminalTurnStatus,
} from "../sessionState.ts";
import { providerRef } from "../threads.ts";
import type { OpenCodeSessionConnection } from "./connection.ts";
import type { OpenCodeSessionState } from "./state.ts";
import type { OpenCodeSessionEvents } from "./events.ts";
import type { OpenCodeSessionRequests } from "./requests.ts";
import type { OpenCodeSessionTurnItems } from "./turnItems.ts";

/** Finalizing turns. */
export const makeOpenCodeSessionTurns = (
  ctx: OpenCodeSessionConnection
    & OpenCodeSessionState
    & OpenCodeSessionEvents
    & OpenCodeSessionRequests
    & OpenCodeSessionTurnItems,
) => {
  const {
    client,
    emitProviderEvent,
    emitProviderTurn,
    emitTextPart,
    itemOrdinal,
    nativeStreamFailureCell,
    pendingRequests,
    resolveRuntimeRequest,
    sessionEntityCell,
    threads,
    updateProviderSession,
    updateProviderThread,
    variantCache,
  } = ctx;
  const finalizeTurn = Effect.fnUntraced(function* (
    state: OpenCodeThreadState,
    turn: ActiveOpenCodeTurn,
    status: TerminalTurnStatus,
    terminal?: {
      readonly failure?: ProviderFailure;
      readonly threadDisposition?: "reusable" | "broken";
    },
  ) {
    // Once claimed, terminal publication must finish even if the routing budget expires.
    return yield* Effect.uninterruptibleMask((restore) =>
      Effect.gen(function* () {
        if (turn.finalized) return;
        if (nativeStreamFailureCell.value !== null) {
          status = "failed";
          terminal = { failure: nativeStreamFailureCell.value, threadDisposition: "broken" };
        }
        let lastError = sessionEntityCell.value.lastError;
        if (status === "completed" && turn.contextOverflow !== null) {
          status = "failed";
          terminal = { failure: turn.contextOverflow };
          lastError = turn.contextOverflow.message;
        }
        turn.finalized = true;
        if (turn.priorWakeSettled !== null)
          yield* Deferred.succeed(turn.priorWakeSettled, undefined);
        const completedAt = yield* DateTime.now;
        for (const part of turn.parts.values()) {
          if (part.type === "text" || part.type === "reasoning") {
            yield* emitTextPart(state, turn, part, true);
          }
        }
        for (const pending of Array.from(pendingRequests.values())) {
          if (
            pending.turn.providerTurnId === turn.providerTurnId ||
            pending.nativeSessionId === state.nativeSessionId
          ) {
            yield* resolveRuntimeRequest(pending.nativeRequestId, "cancelled");
          }
        }
        // Prompts read the catalog only for variants; a completed turn needs its context window.
        const parsedModel = OpenCodeRuntime.parseOpenCodeModelSlug(turn.modelSelection.model);
        if (status === "completed" && turn.usage.lastStep !== null && parsedModel !== null) {
          yield* restore(
            OpenCodeRuntime.readOpenCodeCatalogModel(
              client,
              parsedModel,
              undefined,
              variantCache,
            ),
          ).pipe(Effect.exit);
        }
        // OpenCode can save a submitted prompt after acknowledging Stop.
        const promptDropped = status === "interrupted" && turn.unsentRootPromptId !== null;
        yield* emitProviderTurn(state, turn, status, completedAt, promptDropped);
        const threadDisposition = terminal?.threadDisposition ?? "reusable";
        yield* updateProviderThread(state, {
          status: turn.isRoot ? "active" : threadDisposition === "broken" ? "error" : "idle",
          nativeConversationHeadRef:
            turn.nativeUserMessageId === null
              ? state.providerThread.nativeConversationHeadRef
              : providerRef(turn.nativeUserMessageId, "weak"),
        });
        state.activeTurn = null;
        if (!turn.isRoot) {
          yield* emitProviderEvent({
            type: "node.updated",
            driver: OPENCODE_PROVIDER,
            node: {
              id: turn.rootNodeId,
              threadId: turn.threadId,
              runId: null,
              parentNodeId: null,
              rootNodeId: turn.rootNodeId,
              kind: "root_turn",
              status,
              countsForRun: false,
              providerThreadId: state.providerThread.id,
              providerTurnId: turn.providerTurnId,
              nativeItemRef: providerRef(state.nativeSessionId),
              runtimeRequestId: null,
              checkpointScopeId: null,
              startedAt: turn.startedAt,
              completedAt,
            },
          });
          return;
        }
        const anotherTurnIsActive = Array.from(threads.values()).some(
          (candidate) => candidate.activeTurn?.isRoot === true,
        );
        yield* updateProviderSession(
          anotherTurnIsActive ? "running" : status === "failed" ? "error" : "ready",
          status === "failed" ? lastError : null,
        );
        yield* emitProviderEvent(
          status === "failed"
            ? {
                type: "turn.terminal",
                driver: OPENCODE_PROVIDER,
                providerThreadId: turn.providerThreadId,
                providerTurnId: turn.providerTurnId,
                runOrdinal: turn.runOrdinal,
                failureItemOrdinal: itemOrdinal(
                  turn,
                  `terminal-failure:${turn.providerTurnId}`,
                ),
                status,
                failure:
                  terminal?.failure ??
                  makeProviderFailure({
                    message: sessionEntityCell.value.lastError ?? undefined,
                    class: "provider_error",
                  }),
                threadDisposition,
              }
            : {
                type: "turn.terminal",
                driver: OPENCODE_PROVIDER,
                providerThreadId: turn.providerThreadId,
                providerTurnId: turn.providerTurnId,
                runOrdinal: turn.runOrdinal,
                status,
                failure: null,
                ...(promptDropped ? { promptDropped: true as const } : {}),
                threadDisposition,
              },
        );
      }),
    );
  });

  // A call, not inline checks: TS keeps earlier narrowing of these mutable fields across yields.
  const turnIsLive = (state: OpenCodeThreadState, turn: ActiveOpenCodeTurn) =>
    state.activeTurn === turn && !turn.finalized && !turn.interrupted;
  return { finalizeTurn, turnIsLive };
};

export type OpenCodeSessionTurns = ReturnType<typeof makeOpenCodeSessionTurns>;
