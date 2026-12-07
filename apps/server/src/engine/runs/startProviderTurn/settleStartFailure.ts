import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import { makeProviderFailure } from "@mp-lb/simplkode-provider-core/server/failure";
import { startFailureMessage } from "../turnStartFailures.ts";
import type { TurnStartRunControls } from "../turnStartRunControls.ts";
import type { StartingRun } from "./turnStartState.ts";

/** Fails a starting run whose provider turn could not start. */
export const makeSettleStartFailure = (ctx: TurnStartRunControls) => {
  const { settleRunBeforeStart } = ctx;
  return Effect.fn("ProviderTurnStartService.settleStartFailure")(function* (
    starting: StartingRun,
    failed: {
      readonly signal: string;
      readonly title: string;
      readonly error: Error;
      readonly message?: string;
    },
  ) {
    const { projection, run, rootNode, attempt, providerThread } = starting;
    yield* settleRunBeforeStart({
      run,
      rootNode,
      attempt,
      turnItems: projection.turnItems,
      signal: failed.signal,
      status: "failed",
      now: yield* DateTime.now,
      providerInstanceId: run.providerInstanceId,
      itemProviderThreadId: providerThread.id,
      item: {
        type: "error",
        title: failed.title,
        failure: makeProviderFailure({
          cause: failed.error,
          message: failed.message ?? startFailureMessage(failed.error),
          class: "provider_error",
        }),
      },
    });
  });
};

export type SettleStartFailure = ReturnType<typeof makeSettleStartFailure>;
