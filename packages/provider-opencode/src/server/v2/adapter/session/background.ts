import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import { Session } from "@opencode/client/effect";
import { isWorkActive } from "@mp-lb/simplcode-contracts";
import type { SubagentCall, ThreadState, Wake } from "../sessionState.ts";
import { ref } from "../fields.ts";
import { INTERRUPT_TIMEOUT } from "../constants.ts";
import type { OpenCode2SessionState } from "./state.ts";
import type { OpenCode2SessionThreads } from "./threads.ts";
import type { OpenCode2SessionShells } from "./shells.ts";
import type { OpenCode2SessionFinishTurn } from "./finishTurn.ts";
import type { OpenCode2SessionEvents } from "./events.ts";
import type { OpenCode2SessionStartTurn } from "./startTurn.ts";

/** Running wakes, replaying held events and stopping background work. */
export const makeOpenCode2SessionBackground = (
  ctx: OpenCode2SessionState
    & OpenCode2SessionThreads
    & OpenCode2SessionShells
    & OpenCode2SessionFinishTurn
    & OpenCode2SessionEvents
    & OpenCode2SessionStartTurn,
) => {
  const {
    announced,
    beginTurn,
    busy,
    childOwners,
    clientCell,
    finishTurn,
    lock,
    markUnsettled,
    replayingCell,
    rootOf,
    route,
    runningCalls,
    sessionOfEvent,
    sessionScope,
    sessionsOf,
    settleCall,
    shells,
    stopShell,
    strays,
    syncRoster,
    syncRosterAncestors,
    threads,
  } = ctx;
  const replay = Effect.fnUntraced(function* (wake: Wake) {
    wake.dropped = true;
    replayingCell.value = wake;
    yield* Effect.forEach(wake.events, (event) => route(event, sessionOfEvent(event), true), {
      discard: true,
    }).pipe(Effect.ensuring(Effect.sync(() => (replayingCell.value = undefined))));
  });

  const discardWakes = (caller: ThreadState, wakes: ReadonlyArray<Wake>) => {
    const retired = new Set<string>();
    const retire = (childId: string) => {
      const info = announced.get(childId);
      if (info === undefined) return;
      announced.delete(childId);
      childOwners.delete(childId);
      strays.set(childId, caller);
      retired.add(childId);
      threads.get(info.parentID ?? "")?.stoppedChildren.add(childId);
    };
    for (const wake of wakes) {
      wake.dropped = true;
      for (const childId of wake.children) retire(childId);
    }
    for (let grew = retired.size > 0; grew;) {
      grew = false;
      for (const [childId, info] of announced) {
        if (info.parentID === undefined || !retired.has(info.parentID)) continue;
        retire(childId);
        grew = true;
      }
    }
  };

  // Stop strays serially outside lock; an unresponsive child must not block all events.
  const stopStrays = (thread: ThreadState) =>
    Effect.forEach(
      [...strays].flatMap(([childId, caller]) => (rootOf(caller) === thread ? [childId] : [])),
      (childId) =>
        clientCell.value.session.interrupt({ sessionID: Session.ID.make(childId) }).pipe(
          Effect.asVoid,
          Effect.catchTags({ SessionNotFoundError: () => Effect.void }),
          Effect.timeout(INTERRUPT_TIMEOUT),
          Effect.tap(() => Effect.sync(() => strays.delete(childId))),
          Effect.ignore({ log: true }),
        ),
      { discard: true },
    );

  // User prompts join running autonomous executions, taking ownership and replacing their continuation.
  const takeRunningWake = Effect.fnUntraced(function* (state: ThreadState) {
    const wake = state.wakes.at(-1);
    if (wake?.running !== true) return;
    state.wakes.pop();
    yield* replay(wake);
    for (const session of sessionsOf(state).toReversed()) yield* syncRoster(session);
    yield* syncRosterAncestors(state);
  });

  const runWake = Effect.fnUntraced(function* (
    state: ThreadState,
    turnInput: ProviderAdapter.ProviderAdapterTurnInput,
  ) {
    yield* beginTurn(state, turnInput, false);
    yield* lock.withPermit(
      Effect.gen(function* () {
        const index = state.wakes.findIndex(
          (held) => held.messageId === turnInput.message.messageId,
        );
        if (index < 0) return yield* finishTurn(state, { status: "completed" });
        // Continuations cannot reorder; earlier wakes stranded by cancel or failed dispatch would pin the session.
        discardWakes(state, state.wakes.splice(0, index));
        yield* Effect.forkIn(stopStrays(state), sessionScope);
        const wake = state.wakes.shift()!;
        const turn = state.active;
        if (turn !== undefined && wake.after !== undefined) turn.before = wake.after;
        // Fork and rollback cut where its history begins.
        if (turn !== undefined && wake.first !== undefined) {
          turn.providerTurn = { ...turn.providerTurn, nativeTurnRef: ref(wake.first, "weak") };
        }
        if (wake.running) state.unsettled = false;
        yield* replay(wake);
        for (const session of sessionsOf(state).toReversed()) yield* syncRoster(session);
        yield* syncRosterAncestors(state);
      }),
    );
  });

  const stopBackground = Effect.fnUntraced(function* (state: ThreadState) {
    for (const [id, shell] of shells) {
      if (shell.running && sessionsOf(state).includes(shell.state))
        yield* lock.withPermit(stopShell(id)).pipe(Effect.ignore({ log: true }));
    }
    const calls = runningCalls(state).filter((call) => call.background);
    const callers = sessionsOf(state);
    // Ended subagent calls can run again to answer their own background reports.
    const followUps = callers.filter(
      (caller) =>
        caller.subagent !== undefined &&
        busy.has(caller.sessionId) &&
        !isWorkActive(caller.subagent.call.status),
    );
    // Child sessions are announced before call progress names them; use announcements to stop unnamed children.
    const announcedTo = (caller: ThreadState) =>
      [...announced.values()].flatMap((info) =>
        info.parentID === caller.sessionId ? [info.sessionID] : [],
      );
    const childrenOf = (call: SubagentCall) =>
      call.child === undefined ? announcedTo(call.state) : [call.child.sessionId];
    const children = new Map(
      calls.flatMap((call) => childrenOf(call).map((childId) => [childId, call.state] as const)),
    );
    const unreached = new Set<string>();
    for (const [childId, caller] of children) {
      caller.stoppedChildren.add(childId);
      const reached = yield* clientCell.value.session
        .interrupt({ sessionID: Session.ID.make(childId) })
        .pipe(
          Effect.catchTags({ SessionNotFoundError: () => Effect.void }),
          Effect.timeout(INTERRUPT_TIMEOUT),
          Effect.tapCause((cause) =>
            Effect.logWarning("Could not stop an OpenCode subagent.", cause),
          ),
          Effect.exit,
          Effect.map(Exit.isSuccess),
        );
      if (!reached) unreached.add(childId);
    }
    for (const followUp of followUps) {
      yield* clientCell.value.session
        .interrupt({ sessionID: Session.ID.make(followUp.sessionId) })
        .pipe(
          Effect.catchTags({ SessionNotFoundError: () => Effect.void }),
          Effect.timeout(INTERRUPT_TIMEOUT),
          Effect.ignore({ log: true }),
        );
    }
    yield* lock.withPermit(
      Effect.gen(function* () {
        for (const call of calls) {
          if (childrenOf(call).some((childId) => unreached.has(childId))) continue;
          yield* settleCall(call, "interrupted");
        }
        for (const caller of callers) {
          for (const report of caller.reports.values()) {
            caller.stoppedChildren.add(report.childId);
          }
        }
        const running = state.wakes.some((wake) => wake.running);
        discardWakes(state, state.wakes.splice(0));
        yield* syncRosterAncestors(state);
        if (running) {
          markUnsettled(state);
          yield* clientCell.value.session
            .interrupt({ sessionID: Session.ID.make(state.sessionId) })
            .pipe(Effect.timeout(INTERRUPT_TIMEOUT), Effect.ignore({ log: true }));
        }
      }),
    );
    yield* stopStrays(state);
  });
  return { replay, discardWakes, stopStrays, takeRunningWake, runWake, stopBackground };
};

export type OpenCode2SessionBackground = ReturnType<typeof makeOpenCode2SessionBackground>;
