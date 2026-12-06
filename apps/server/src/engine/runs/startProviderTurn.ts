import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import type { Run } from "@mp-lb/simplcode-contracts";
import {
  CUT_TURN_SETTLED,
  isProviderTurnStartError,
  ProviderTurnStartError,
} from "./turnStartFailures.ts";
import type { TurnStartContext } from "./turnStartContext.ts";
import type { TurnStartRunControls } from "./turnStartRunControls.ts";
import type { ProviderTurnStartServiceShape } from "./ProviderTurnStartService.ts";
import { makeFitResumedThread } from "./startProviderTurn/fitResumedThread.ts";
import { makeHandToRunExecution } from "./startProviderTurn/handToRunExecution.ts";
import { makeHandoffContextForThread } from "./startProviderTurn/handoffContextForThread.ts";
import { makeHasRejectedNativeHistory } from "./startProviderTurn/hasRejectedNativeHistory.ts";
import { makeLoadConversation } from "./startProviderTurn/loadConversation.ts";
import { makeLoadFromProvider } from "./startProviderTurn/loadFromProvider.ts";
import { makeLoadProviderThread } from "./startProviderTurn/loadProviderThread.ts";
import { makeLoadStartingRun } from "./startProviderTurn/loadStartingRun.ts";
import { makeOpenProviderSession } from "./startProviderTurn/openProviderSession.ts";
import { makePersistHandoff } from "./startProviderTurn/persistHandoff.ts";
import { makePrepareHandoffDelivery } from "./startProviderTurn/prepareHandoffDelivery.ts";
import { makePreparePromptInputs } from "./startProviderTurn/preparePromptInputs.ts";
import { makePrepareRecoveryHandoff } from "./startProviderTurn/prepareRecoveryHandoff.ts";
import { makePrepareRetryHandoff } from "./startProviderTurn/prepareRetryHandoff.ts";
import { makePrepareRunControls } from "./startProviderTurn/prepareRunControls.ts";
import { makeRecoverAbandonedTurns } from "./startProviderTurn/recoverAbandonedTurns.ts";
import { makeRecoveryTurnItem } from "./startProviderTurn/recoveryTurnItem.ts";
import { makeReplaceNativeThread } from "./startProviderTurn/replaceNativeThread.ts";
import { makeResolveTurnContext } from "./startProviderTurn/resolveTurnContext.ts";
import { makeSettleAccountCommand } from "./startProviderTurn/settleAccountCommand.ts";
import { makeSettleCutTurn } from "./startProviderTurn/settleCutTurn.ts";
import { makeSettleOversizedMessage } from "./startProviderTurn/settleOversizedMessage.ts";
import { makeSettleStartFailure } from "./startProviderTurn/settleStartFailure.ts";
import type { TurnStart, TurnStartInput } from "./startProviderTurn/turnStartState.ts";
import { makeWriteRunningTransition } from "./startProviderTurn/writeRunningTransition.ts";

/**
 * Starts a run's provider turn: opens or resumes its provider session, delivers context and
 * the prompt, and hands the turn to run execution.
 */
export const makeStartProviderTurn = (ctx: TurnStartContext & TurnStartRunControls) => {
  const settleStartFailure = makeSettleStartFailure(ctx);
  const loadFromProvider = makeLoadFromProvider(settleStartFailure);
  const handoffContextForThread = makeHandoffContextForThread(ctx);
  const prepareRetryHandoff = makePrepareRetryHandoff(ctx);
  const loadStartingRun = makeLoadStartingRun(ctx);
  const settleOversizedMessage = makeSettleOversizedMessage(ctx);
  const settleAccountCommand = makeSettleAccountCommand(ctx);
  const prepareRunControls = makePrepareRunControls(ctx, settleStartFailure);
  const recoverAbandonedTurns = makeRecoverAbandonedTurns(ctx, settleStartFailure);
  const openProviderSession = makeOpenProviderSession(ctx, settleStartFailure);
  const settleCutTurn = makeSettleCutTurn(ctx);
  const preparePromptInputs = makePreparePromptInputs(ctx);
  const loadProviderThread = makeLoadProviderThread({
    loadFromProvider,
    prepareRecoveryHandoff: makePrepareRecoveryHandoff(ctx),
    hasRejectedNativeHistory: makeHasRejectedNativeHistory(ctx),
    fitResumedThread: makeFitResumedThread({ handoffContextForThread, prepareRetryHandoff }),
    replaceNativeThread: makeReplaceNativeThread(ctx, {
      settleStartFailure,
      loadFromProvider,
      recoveryTurnItem: makeRecoveryTurnItem(ctx),
    }),
  });
  const resolveTurnContext = makeResolveTurnContext({
    settleStartFailure,
    handoffContextForThread,
    prepareRetryHandoff,
  });
  const writeRunningTransition = makeWriteRunningTransition(ctx);
  const prepareHandoffDelivery = makePrepareHandoffDelivery({
    persistHandoff: makePersistHandoff(ctx),
  });
  const handToRunExecution = makeHandToRunExecution(ctx);
  const loadConversation = makeLoadConversation(ctx);

  const start = Effect.fn("engine.providerTurnStart.start")(function* (
    input: TurnStartInput,
    captureStartingRun: (run: Run) => void,
  ) {
    const starting = yield* loadStartingRun(input, captureStartingRun);
    if (starting === undefined) return;
    if (yield* settleOversizedMessage(starting)) return;
    if (yield* settleAccountCommand(starting)) return;
    const setup = yield* prepareRunControls(starting);
    if (setup === undefined) return;
    const providerTurns = yield* recoverAbandonedTurns(starting);
    if (providerTurns === undefined) return;
    const opened = yield* openProviderSession({ ...starting, ...setup });
    if (opened === undefined) return;
    const cut = yield* settleCutTurn({ ...starting, ...opened }, providerTurns);
    if (cut.type === "done") return cut.value;
    const prompt = yield* preparePromptInputs(starting);
    const turnStart: TurnStart = { ...starting, ...setup, ...opened, ...prompt };
    const loaded = yield* loadProviderThread(turnStart);
    if (loaded === undefined) return;
    const context = yield* resolveTurnContext(turnStart, loaded);
    if (context === undefined) return;
    // Read before the running write, so a failed read fails the start rather than the run.
    const conversation = yield* loadConversation(turnStart);
    const running = yield* writeRunningTransition(turnStart, loaded, context);
    if (running === undefined) return;
    const delivery = yield* prepareHandoffDelivery(turnStart, loaded, context, running);
    return handToRunExecution(turnStart, context, running, delivery, conversation);
  });

  const startTurn: ProviderTurnStartServiceShape["start"] = Effect.fn(
    "ProviderTurnStartService.start",
  )(
    function* (input) {
      let startingRun: Run | undefined;
      const captureStartingRun = (run: Run) => {
        startingRun = run;
      };
      return yield* Effect.gen(function* () {
        // Settling a turn a restart cut off changes what a start reads, so it starts once more.
        const providerTurn = yield* start(input, captureStartingRun).pipe(
          Effect.filterOrElse(
            (started) => started !== CUT_TURN_SETTLED,
            () => start(input, captureStartingRun),
          ),
          Effect.map((started) => (started === CUT_TURN_SETTLED ? undefined : started)),
        );
        if (providerTurn !== undefined) {
          // Run execution owns finalization after the running write. A later
          // failure must not settle a replacement attempt committed by steering.
          yield* providerTurn.pipe(
            Effect.catchCauseIf(
              (cause) => !Cause.hasInterruptsOnly(cause),
              (cause) =>
                Effect.logWarning(
                  "Run execution failed after starting",
                  { runId: input.runId },
                  cause,
                ),
            ),
          );
        }
      }).pipe(
        Effect.catchCauseIf(
          (cause) => !Cause.hasInterruptsOnly(cause),
          (cause) =>
            Effect.fail(
              new ProviderTurnStartError({
                runId: input.runId,
                cause: Cause.squash(cause),
                ...(startingRun?.activeAttemptId == null || startingRun.rootNodeId == null
                  ? {}
                  : {
                      attemptId: startingRun.activeAttemptId,
                      rootNodeId: startingRun.rootNodeId,
                    }),
              }),
            ),
        ),
      );
    },
    (effect, input) =>
      effect.pipe(
        Effect.mapError((cause) =>
          isProviderTurnStartError(cause)
            ? cause
            : new ProviderTurnStartError({ runId: input.runId, cause }),
        ),
      ),
  );
  return { start, startTurn };
};
