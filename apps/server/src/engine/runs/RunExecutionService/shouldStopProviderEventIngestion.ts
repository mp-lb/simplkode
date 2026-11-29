import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import { childTurnsContinue } from "../runOwnedSubagents.ts";
import type { RunExecutionServiceStartRootRunInput } from "../RunExecutionService.ts";
import type { RootRunState } from "./RootRunState.ts";

const agentTurnsSettled = Effect.fnUntraced(function* (state: RootRunState) {
  const {
    activeChildProviderTurns,
    activeChildSubagents,
    pendingBackgroundProviderTurns,
    rootTerminalSeen,
    terminalEvent,
  } = state;
  if (!(yield* Ref.get(rootTerminalSeen))) {
    return false;
  }
  const terminal = yield* Ref.get(terminalEvent);
  if (
    terminal !== null &&
    terminal.status !== "completed" &&
    !childTurnsContinue(terminal)
  ) {
    return true;
  }
  if (pendingBackgroundProviderTurns.size > 0) {
    return false;
  }
  const childProviderTurns = yield* Ref.get(activeChildProviderTurns);
  if (childProviderTurns.size > 0) {
    return false;
  }
  const childSubagents = yield* Ref.get(activeChildSubagents);
  return childSubagents.size === 0;
});

// Claude background Bash has no turn-item projection. Use only the
// thread-scoped probe: session-wide pending work (siblings, wake
// buffers, session subagents) must not pin this root subscription.
const threadHasPendingBackgroundWork = Effect.fnUntraced(function* (
  input: RunExecutionServiceStartRootRunInput,
  state: RootRunState,
) {
  const { latestProviderThread } = state;
  // The live probe reads adapter state, which can be ahead of the events consumed here.
  if (state.rootSnapshotPendingWork) {
    return true;
  }
  if (input.session.hasPendingBackgroundWorkForThread === undefined) {
    return false;
  }
  return yield* input.session
    .hasPendingBackgroundWorkForThread(yield* Ref.get(latestProviderThread))
    .pipe(Effect.catchCause(() => Effect.succeed(false)));
});

/**
 * Whether the run's provider event subscription can close: the root turn and every child turn
 * it owns have settled, and no background work it tracks can still report.
 */
export const shouldStopProviderEventIngestion = Effect.fnUntraced(function* (
  input: RunExecutionServiceStartRootRunInput,
  state: RootRunState,
) {
  const {
    activeBackgroundTurnItems,
    childSnapshotPendingWork,
    providerThreadOwnerLost,
    terminalEvent,
  } = state;
  if (!(yield* agentTurnsSettled(state))) {
    return false;
  }
  const terminal = yield* Ref.get(terminalEvent);
  if (
    terminal !== null &&
    terminal.status !== "completed" &&
    !childTurnsContinue(terminal)
  ) {
    // A failed turn can leave background work running in a live provider process.
    return (
      terminal.status !== "failed" ||
      (yield* Ref.get(providerThreadOwnerLost)) ||
      !(yield* threadHasPendingBackgroundWork(input, state))
    );
  }
  // Newly owned items depend on adapters emitting a non-terminal event before the root
  // terminal. Owner loss (a newer run claimed lastRunOrdinal) must not close this stream
  // while these sets are non-empty: turn_item.updated writes are not ownership-gated, so
  // late completions still land.
  const backgroundItems = yield* Ref.get(activeBackgroundTurnItems);
  if (backgroundItems.size > 0 || childSnapshotPendingWork.size > 0) {
    return false;
  }
  if (yield* Ref.get(providerThreadOwnerLost)) {
    return true;
  }
  return !(yield* threadHasPendingBackgroundWork(input, state));
});
