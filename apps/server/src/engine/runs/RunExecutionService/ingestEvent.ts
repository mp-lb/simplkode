import * as Cause from "effect/Cause";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import type { RunExecutionContext } from "../runExecutionContext.ts";
import type { RunExecutionServiceStartRootRunInput } from "../RunExecutionService.ts";
import type { makeFinalizeRootRun } from "./finalizeRootRun.ts";
import type { makeIngestDelivered } from "./ingestDelivered.ts";
import { isTerminalProviderTurnStatus } from "./isTerminalProviderTurnStatus.ts";
import type { RootRunState } from "./RootRunState.ts";
import { scheduleIdleFlush } from "./scheduleIdleFlush.ts";
import { trackChildLifecycle } from "./trackChildLifecycle.ts";

/**
 * Ingests one routed provider event into the run: stores it (or reserves the position of held
 * text), records what the run tracks from it, and finalizes the run on its root terminal.
 */
export const makeIngestEvent = (
  ctx: RunExecutionContext,
  modules: ReturnType<typeof makeIngestDelivered> & ReturnType<typeof makeFinalizeRootRun>,
) => {
  const { scope, threadCommands, turnItemPositions } = ctx;
  const { finalizeRootRun, ingestDelivered } = modules;
  const ingestEvent = Effect.fnUntraced(function* (
    input: RunExecutionServiceStartRootRunInput,
    state: RootRunState,
    {
      event,
      accepted,
    }: {
      event: ProviderAdapter.ProviderAdapterEvent;
      accepted: boolean;
    },
  ) {
    const {
      assistantStreaming,
      childSnapshotPendingWork,
      eventRouting,
      latestProviderThread,
      latestRootProviderTurn,
      latestTurnItemOrdinal,
      pendingBackgroundProviderTurns,
      reservedHeldTurnItemIds,
      rootTerminalSeen,
      terminalEvent,
    } = state;
    if (!accepted) return;
    if (
      event.type === "provider_turn.updated" &&
      event.providerTurn.runAttemptId === input.attempt.id &&
      event.providerTurn.providerThreadId === input.providerThread.id
    ) {
      yield* Ref.set(latestRootProviderTurn, event.providerTurn);
    }
    let storedEventCount = 0;
    const deliveredEvent = assistantStreaming.filter(
      event,
      DateTime.toEpochMillis(yield* DateTime.now),
    );
    const startedRootTurn =
      event.type === "provider_turn.updated" &&
      event.providerTurn.runAttemptId === input.attempt.id &&
      event.providerTurn.providerThreadId === input.providerThread.id &&
      !isTerminalProviderTurnStatus(event.providerTurn.status) &&
      !state.rootTurnOwnershipChecked
        ? event.providerTurn
        : undefined;
    const shouldStartProviderTurn = input.shouldStartProviderTurn;
    if (deliveredEvent && startedRootTurn !== undefined && shouldStartProviderTurn) {
      state.rootTurnOwnershipChecked = true;
      // Stop plans under this lock from stored turns. Storing the first turn and rechecking
      // the attempt under it means Stop either saw the turn or already settled the run.
      const [stored, owned] = yield* threadCommands.withLock(
        input.run.threadId,
        Effect.all([
          ingestDelivered(input, state, event, deliveredEvent),
          shouldStartProviderTurn().pipe(Effect.orElseSucceed(() => true)),
        ]),
      );
      storedEventCount = stored;
      if (!owned) {
        yield* Ref.get(latestProviderThread).pipe(
          Effect.flatMap((providerThread) =>
            input.session.interruptTurn({
              providerThread,
              providerTurnId: startedRootTurn.id,
            }),
          ),
          Effect.catchCauseIf(
            (cause) => !Cause.hasInterruptsOnly(cause),
            (cause) =>
              Effect.logWarning(
                "engine failed to interrupt a provider turn that started after Stop",
                { runId: input.run.id, cause },
              ),
          ),
          Effect.forkIn(scope),
        );
      }
    } else if (deliveredEvent) {
      storedEventCount = yield* ingestDelivered(input, state, event, deliveredEvent);
    } else if (
      event.type === "turn_item.updated" &&
      (event.turnItem.type === "assistant_message" || event.turnItem.type === "reasoning") &&
      event.turnItem.streaming &&
      !reservedHeldTurnItemIds.has(event.turnItem.id)
    ) {
      yield* turnItemPositions.allocate({
        threadId: event.turnItem.threadId,
        turnItemId: event.turnItem.id,
        runId: event.turnItem.runId,
      });
      reservedHeldTurnItemIds.add(event.turnItem.id);
    }
    if (event.type === "provider_thread.updated") {
      if (event.providerThread.id === input.providerThread.id && storedEventCount > 0) {
        yield* Ref.set(latestProviderThread, event.providerThread);
        state.rootSnapshotPendingWork =
          event.pendingBackgroundWork === true ||
          (event.providerThread.pendingBackgroundTasks?.length ?? 0) > 0;
      } else if (event.providerThread.id !== input.providerThread.id) {
        if (event.pendingBackgroundWork === true) {
          childSnapshotPendingWork.add(event.providerThread.id);
        } else if (event.pendingBackgroundWork === false) {
          childSnapshotPendingWork.delete(event.providerThread.id);
        }
      }
    }
    if (
      event.type === "turn_item.updated" &&
      event.turnItem.providerTurnId === (yield* Ref.get(eventRouting)).rootProviderTurnId
    ) {
      yield* Ref.update(latestTurnItemOrdinal, (current) =>
        Math.max(current, event.turnItem.ordinal),
      );
    }
    if (event.type === "turn.terminal") {
      yield* Ref.set(terminalEvent, event);
      yield* Ref.set(rootTerminalSeen, true);
      yield* finalizeRootRun(input, state, event);
    }
    if (event.type === "background_work.updated") {
      if (event.pending) {
        pendingBackgroundProviderTurns.add(event.providerTurnId);
      } else {
        pendingBackgroundProviderTurns.delete(event.providerTurnId);
      }
    }
    yield* trackChildLifecycle(input, state, event, deliveredEvent !== null);
    yield* scheduleIdleFlush(state);
  });
  return { ingestEvent };
};
