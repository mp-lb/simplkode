import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import { isWorkActive, type Subagent } from "@mp-lb/simplcode-contracts";
import type { SubagentCall, ThreadState, TurnTerminal } from "../sessionState.ts";
import { turnTokenUsage } from "../turns.ts";
import type { OpenCode2SessionInput } from "../adapterContext.ts";
import type { OpenCode2SessionState } from "./state.ts";
import type { OpenCode2SessionThreads } from "./threads.ts";
import type { OpenCode2SessionModels } from "./models.ts";
import type { OpenCode2SessionTurnItems } from "./turnItems.ts";
import type { OpenCode2SessionTools } from "./tools.ts";
import type { OpenCode2SessionTurns } from "./turns.ts";
import type { OpenCode2SessionSubagents } from "./subagents.ts";
import type { OpenCode2SessionRequests } from "./requests.ts";

/** Finishing turns and settling their calls. */
export const makeOpenCode2SessionFinishTurn = (
  ctx: OpenCode2SessionInput
    & OpenCode2SessionState
    & OpenCode2SessionThreads
    & OpenCode2SessionModels
    & OpenCode2SessionTurnItems
    & OpenCode2SessionTools
    & OpenCode2SessionTurns
    & OpenCode2SessionSubagents
    & OpenCode2SessionRequests,
) => {
  const {
    callsAbove,
    callsAttachedTo,
    directoryOf,
    driver,
    emit,
    emitCompaction,
    emitProviderThread,
    emitProviderTurn,
    emitRetry,
    emitSubagent,
    emitText,
    emitTool,
    ordinalOf,
    pending,
    readModels,
    retainedRequestsOf,
    sessionScope,
    setSessionStatus,
    settleRequest,
    threads,
    windowOf,
  } = ctx;
  const settleCall: (
    call: SubagentCall,
    status: Subagent["status"],
    result?: string,
  ) => Effect.Effect<void> = Effect.fnUntraced(function* (call, status, result) {
    if (!isWorkActive(call.status)) return;
    call.status = status;
    call.completedAt = yield* DateTime.now;
    if (result !== undefined) call.result = result;
    call.state.calls.delete(call.toolId);
    const child = call.child;
    if (child !== undefined) {
      for (const nested of Array.from(child.calls.values())) {
        if (nested.background && status !== "failed") continue;
        yield* settleCall(nested, status === "completed" ? "interrupted" : status);
      }
      if (child.active !== undefined && status !== "completed") {
        yield* finishTurn(child, { status: "interrupted" });
      }
      child.sessionScopedBackground = false;
      child.providerThread = {
        ...child.providerThread,
        status: "idle",
        updatedAt: call.completedAt,
      };
      yield* emitProviderThread(child);
    }
    yield* emitSubagent(call);
  });

  const finishTurn = Effect.fnUntraced(function* (
    state: ThreadState,
    terminal: TurnTerminal,
    threadDisposition: "reusable" | "broken" = "reusable",
  ) {
    const turn = state.active;
    if (turn === undefined) return;
    const promptDropped = terminal.status === "interrupted" && turn.unsent;
    state.active = undefined;
    for (const inboxID of turn.steers) state.strandedSteers.add(inboxID);
    for (const entry of pending.values()) {
      const background = callsAbove(entry.sessionId).some((call) => call.background);
      if (
        entry.sessionId === state.sessionId ||
        (entry.turn === turn && !(background && terminal.status !== "failed"))
      ) {
        yield* settleRequest(entry, "cancelled");
      }
    }
    const completedAt = yield* DateTime.now;
    for (const open of turn.texts.values()) {
      yield* emitText(state, turn, open.block, open.kind, (text) => text, true);
    }
    for (const id of turn.tools.keys()) {
      if ([...state.imageJobs.values()].some((job) => job.turn === turn && job.toolId === id))
        continue;
      yield* emitTool(
        state,
        turn,
        id,
        terminal.status === "completed" ? "completed" : "interrupted",
      );
    }
    for (const call of Array.from(state.calls.values())) {
      if (call.turn !== turn) continue;
      if (call.background && terminal.status !== "failed") continue;
      yield* settleCall(call, terminal.status === "completed" ? "completed" : terminal.status);
    }
    if (state.subagent !== undefined) {
      yield* emit({
        type: "node.updated",
        driver,
        node: {
          id: turn.input.rootNodeId,
          threadId: turn.input.threadId,
          runId: null,
          parentNodeId: null,
          rootNodeId: turn.input.rootNodeId,
          kind: "root_turn",
          status: terminal.status,
          countsForRun: false,
          providerThreadId: state.providerThread.id,
          providerTurnId: turn.providerTurn.id,
          nativeItemRef: turn.providerTurn.nativeTurnRef,
          runtimeRequestId: null,
          checkpointScopeId: null,
          startedAt: turn.providerTurn.startedAt,
          completedAt,
        },
      });
    }
    yield* emitCompaction(state, turn, terminal.status === "failed" ? "failed" : "interrupted");
    yield* emitRetry(
      state,
      turn,
      terminal.status,
      terminal.status === "failed" ? terminal.failure : undefined,
    );
    const window = windowOf(turn.input.runtimePolicy.cwd, turn.input.modelSelection.model);
    const lastStep = turn.lastStep;
    yield* emitProviderTurn(turn, {
      ...turn.providerTurn,
      status: terminal.status,
      completedAt,
      ...(promptDropped ? { promptDropped: true } : {}),
      turnTokenUsage: turnTokenUsage(turn, terminal.status),
      ...(lastStep === undefined
        ? {}
        : {
            tokenUsage: {
              usedTokens:
                lastStep.input + lastStep.cache.read + lastStep.cache.write + lastStep.output,
              maxTokens: window ?? null,
              inputTokens: lastStep.input + lastStep.cache.read + lastStep.cache.write,
              cachedInputTokens: lastStep.cache.read,
              outputTokens: lastStep.output,
              reasoningOutputTokens: lastStep.reasoning,
              updatedAt: DateTime.formatIso(completedAt),
            },
          }),
    });
    // Subagent turns are runless; their calls own settlement.
    if (state.subagent !== undefined) {
      const call = state.subagent.call;
      for (const attached of callsAttachedTo(state)) {
        if (attached.run === state.subagent.turns) attached.answer = turn.answer;
      }
      if (!call.background && terminal.status !== "completed") {
        yield* settleCall(call, terminal.status);
      }
      if (terminal.status === "failed") {
        // Background calls settle when the parent reads a report; failed children have no report.
        // Fail every attached call so earlier background calls cannot leave phantom work,
        // regardless of which call joined last or is still foreground.
        for (const attached of callsAttachedTo(state)) {
          yield* settleCall(attached, terminal.status, terminal.failure.message);
        }
      }
      return;
    }
    state.providerThread = {
      ...state.providerThread,
      status: threadDisposition === "broken" ? "error" : "idle",
      updatedAt: completedAt,
    };
    yield* emitProviderThread(state);
    const anyActive = [...threads.values()].some(
      (candidate) => candidate.subagent === undefined && candidate.active !== undefined,
    );
    yield* setSessionStatus(pending.size > 0 ? "waiting" : anyActive ? "running" : "ready", null);
    const base = {
      type: "turn.terminal" as const,
      driver,
      // Native forks change thread IDs; terminal events must retain the recorded start identity.
      providerThreadId: turn.providerTurn.providerThreadId,
      providerTurnId: turn.providerTurn.id,
      runOrdinal: turn.input.runOrdinal,
      threadDisposition,
      ...(promptDropped ? { promptDropped: true as const } : {}),
      ...retainedRequestsOf(turn),
    };
    yield* emit(
      terminal.status === "failed"
        ? {
            ...base,
            status: "failed",
            failure: terminal.failure,
            failureItemOrdinal: ordinalOf(turn, `terminal-failure:${turn.providerTurn.id}`),
            ...(turn.retry === undefined
              ? {}
              : { retry: turn.retry.retry, retryStartedAt: turn.retry.startedAt }),
          }
        : { ...base, status: terminal.status, failure: null },
    );
    // Cold servers list models lazily; refresh unknown windows off-stream for the next turn.
    if (window === undefined) {
      yield* Effect.forkIn(readModels(directoryOf(turn.input.runtimePolicy.cwd)), sessionScope);
    }
  });
  return { settleCall, finishTurn };
};

export type OpenCode2SessionFinishTurn = ReturnType<typeof makeOpenCode2SessionFinishTurn>;
