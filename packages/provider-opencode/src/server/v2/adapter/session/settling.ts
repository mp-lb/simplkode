import * as Effect from "effect/Effect";
import type { ActiveTurn, ThreadState, TurnTerminal } from "../sessionState.ts";
import { INVENTORY_TIMEOUT } from "../constants.ts";
import type { OpenCode2SessionState } from "./state.ts";
import type { OpenCode2SessionGoals } from "./goals.ts";
import type { OpenCode2SessionFinishTurn } from "./finishTurn.ts";

/** Ending executions and settling idle threads, refreshing their goals. */
export const makeOpenCode2SessionSettling = (
  ctx: OpenCode2SessionState & OpenCode2SessionGoals & OpenCode2SessionFinishTurn,
) => {
  const { announced, finishTurn, goalHoldsTurn, lock, readGoal, sessionScope, threads } = ctx;
  const holderOf = (sessionId: string) => {
    const own = threads.get(sessionId);
    if (own !== undefined) return own.wakes.at(-1)?.running === true ? own : undefined;
    const parent = announced.get(sessionId)?.parentID;
    const holder = parent === undefined ? undefined : threads.get(parent);
    return holder !== undefined && holder.active === undefined && holder.wakes.length > 0
      ? holder
      : undefined;
  };

  // Undelivered steers start another execution owned by this turn; Stop starts nothing.
  const endExecution = Effect.fnUntraced(function* (
    state: ThreadState,
    turn: ActiveTurn,
    end: TurnTerminal,
  ) {
    if (end.status === "completed" && (turn.steers.size > 0 || goalHoldsTurn(state))) {
      turn.heldEnd = end;
      // OpenCode can pause a goal without telling this server, such as another process's
      // restart sweep, so confirm the goal is still active before waiting on it.
      if (goalHoldsTurn(state) && !state.goalRefreshing) yield* refreshGoal(state);
      return;
    }
    yield* finishTurn(state, end);
  });

  const endIfSettled = (state: ThreadState, turn: ActiveTurn) =>
    turn.heldEnd !== undefined && turn.steers.size === 0 && !goalHoldsTurn(state)
      ? finishTurn(state, turn.heldEnd)
      : Effect.void;

  // Holds a goal turn until OpenCode's goal is read again; a failed read releases it.
  const refreshGoal = Effect.fnUntraced(function* (state: ThreadState) {
    state.goalFresh = false;
    state.goalRefreshing = true;
    state.goalRevision += 1;
    const revision = state.goalRevision;
    yield* Effect.forkIn(
      readGoal(state).pipe(
        Effect.timeout(INVENTORY_TIMEOUT),
        Effect.catch(() =>
          Effect.logWarning("Could not refresh OpenCode goal state.").pipe(Effect.as(false)),
        ),
        Effect.flatMap((applied) =>
          lock.withPermit(
            Effect.gen(function* () {
              if (state.goalRevision === revision) state.goalRefreshing = false;
              // A newer goal event or a reconnect's read owns settlement now.
              else if (!applied) return;
              if (state.active !== undefined) yield* endIfSettled(state, state.active);
            }),
          ),
        ),
      ),
      sessionScope,
    );
  });
  return { holderOf, endExecution, endIfSettled, refreshGoal };
};

export type OpenCode2SessionSettling = ReturnType<typeof makeOpenCode2SessionSettling>;
