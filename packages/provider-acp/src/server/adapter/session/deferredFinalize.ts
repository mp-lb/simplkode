import * as Effect from "effect/Effect";
import { ACP_DEFERRED_FINALIZE_DEBOUNCE, ACP_OPEN_REPLY_QUIET_LIMIT } from "../constants.ts";
import type { AcpSessionInput } from "../adapterContext.ts";
import type { AcpSessionIds } from "./ids.ts";
import type { AcpSessionState } from "./state.ts";
import type { AcpSessionBackgroundWork } from "./backgroundWork.ts";
import type { AcpSessionTurns } from "./turns.ts";

/** Finalizing a settled prompt's turn once the background work holding it ends. */
export const makeAcpSessionDeferredFinalize = (
  ctx: AcpSessionInput
    & AcpSessionIds
    & AcpSessionState
    & AcpSessionBackgroundWork
    & AcpSessionTurns,
) => {
  const {
    defersFinalizeForBackgroundWorkCell,
    finalizeTurn,
    flavor,
    hasDeferredBackgroundWork,
    options,
    scheduleDeferredFinalizeCell,
    sessionScope,
  } = ctx;
  scheduleDeferredFinalizeCell.value = Effect.fn("scheduleDeferredFinalize")(function* (context) {
    if (!defersFinalizeForBackgroundWorkCell.value) return;
    if (!context.promptSettled || context.finalized || context.interrupted) return;
    if (hasDeferredBackgroundWork(context)) return;
    context.backgroundFinalizeGeneration += 1;
    const generation = context.backgroundFinalizeGeneration;
    const replyOpen = context.replyOpen;
    const debounce = replyOpen ? ACP_OPEN_REPLY_QUIET_LIMIT : ACP_DEFERRED_FINALIZE_DEBOUNCE;
    yield* Effect.gen(function* () {
      yield* Effect.sleep(debounce);
      const stillCurrent = () =>
        !context.finalized &&
        !context.interrupted &&
        context.backgroundFinalizeGeneration === generation &&
        !hasDeferredBackgroundWork(context);
      if (!stillCurrent()) return;
      const pendingReply =
        !replyOpen && flavor.hasPendingReply !== undefined
          ? yield* flavor.hasPendingReply(context.nativeThreadId)
          : false;
      if (!stillCurrent()) return;
      if (pendingReply) {
        context.replyOpen = true;
        yield* scheduleDeferredFinalizeCell.value(context);
        return;
      }
      const status = context.promptSettledStatus ?? "completed";
      yield* finalizeTurn(context, status);
    }).pipe(Effect.forkIn(sessionScope), Effect.asVoid);
    yield* options.testHooks?.onDeferredFinalizeScheduled?.(debounce) ?? Effect.void;
  });
  return {};
};
