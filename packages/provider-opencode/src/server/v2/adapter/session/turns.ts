import type { ProviderTurn } from "@mp-lb/simplcode-contracts";
import type { ActiveTurn, TurnOwner } from "../sessionState.ts";
import type { OpenCode2SessionInput } from "../adapterContext.ts";
import type { OpenCode2SessionState } from "./state.ts";
import type { OpenCode2SessionThreads } from "./threads.ts";

/** Turns: making and reporting them. */
export const makeOpenCode2SessionTurns = (
  ctx: OpenCode2SessionInput & OpenCode2SessionState & OpenCode2SessionThreads,
) => {
  const { driver, emit, pending } = ctx;
  // A background child's question outlives its parent's turn; keep the ingestor from dismissing it.
  const retainedRequestsOf = (turn: ActiveTurn) => {
    const ids = [...pending.values()].flatMap((entry) =>
      entry.turn === turn ? [entry.request.id] : [],
    );
    return ids.length === 0 ? {} : { retainedRuntimeRequestIds: ids };
  };

  const emitProviderTurn = (turn: ActiveTurn, providerTurn: ProviderTurn) =>
    emit({
      type: "provider_turn.updated",
      driver,
      threadId: turn.input.threadId,
      providerTurn,
      ...(providerTurn.completedAt === null ? {} : retainedRequestsOf(turn)),
    });

  const makeTurn = (
    owner: TurnOwner,
    providerTurn: ProviderTurn,
    options: { readonly scope: string; readonly awaitingStart: boolean },
  ): ActiveTurn => ({
    input: owner,
    providerTurn,
    texts: new Map(),
    answer: undefined,
    closingText: undefined,
    tools: new Map(),
    startedAt: new Map(),
    ordinals: new Map(),
    nextOrdinal: providerTurn.ordinal * 100 + 1,
    usage: { input: 0, cached: 0, cacheWrite: 0, output: 0, reasoning: 0 },
    startedSteps: 0,
    missedEvents: false,
    steps: 0,
    models: new Set(),
    lastStep: undefined,
    before: undefined,
    compaction: undefined,
    compactions: 0,
    todoPlanId: undefined,
    retry: undefined,
    interrupted: false,
    unsent: false,
    steers: new Set(),
    settledInbox: new Set(),
    heldEnd: undefined,
    awaitingStart: options.awaitingStart,
    scope: options.scope,
    usedSubagents: false,
  });
  return { retainedRequestsOf, emitProviderTurn, makeTurn };
};

export type OpenCode2SessionTurns = ReturnType<typeof makeOpenCode2SessionTurns>;
