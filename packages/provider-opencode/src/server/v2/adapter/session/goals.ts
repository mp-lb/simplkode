import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import type { ThreadState } from "../sessionState.ts";
import { decodeGoal, type NativeGoal } from "../schemas.ts";
import type { OpenCode2SessionState } from "./state.ts";
import type { OpenCode2SessionThreads } from "./threads.ts";

/** Native goals: reading a thread's goal and whether it holds the turn. */
export const makeOpenCode2SessionGoals = (ctx: OpenCode2SessionState & OpenCode2SessionThreads) => {
  const { clientCell, emitProviderThread, lock, supportsNativeGoals } = ctx;
  const goalHoldsTurn = (state: ThreadState) =>
    supportsNativeGoals() &&
    (state.goalRefreshing || (state.goalFresh && state.providerThread.goal?.status === "active"));

  // Goal changes share the event stream, so do not create a span per notification.
  const updateGoal = Effect.fnUntraced(function* (
    state: ThreadState,
    goal: typeof NativeGoal.Type,
  ) {
    state.goalRevision += 1;
    state.goalFresh = true;
    state.goalRefreshing = false;
    state.providerThread = {
      ...state.providerThread,
      goal:
        goal === null
          ? null
          : {
              objective: goal.objective,
              status: goal.status,
              checks: goal.rounds,
              ...(goal.reason === undefined ? {} : { lastCheck: goal.reason }),
            },
      updatedAt: yield* DateTime.now,
    };
    yield* emitProviderThread(state);
  });

  const readGoal = Effect.fn("OpenCode2Adapter.readGoal")(function* (state: ThreadState) {
    const revision = state.goalRevision;
    const result = yield* clientCell.value.rpc.call({
      rpcID: "opencode.goal",
      method: "get",
      location: { directory: state.directory },
      input: { sessionID: state.sessionId },
    });
    const goal = yield* decodeGoal(result.output);
    return yield* lock.withPermit(
      Effect.gen(function* () {
        if (state.goalRevision !== revision) return false;
        yield* updateGoal(state, goal);
        return true;
      }),
    );
  });
  return { goalHoldsTurn, updateGoal, readGoal };
};

export type OpenCode2SessionGoals = ReturnType<typeof makeOpenCode2SessionGoals>;
