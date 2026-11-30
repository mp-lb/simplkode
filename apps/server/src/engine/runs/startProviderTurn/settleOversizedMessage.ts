import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import { PROVIDER_SEND_TURN_MAX_INPUT_CHARS } from "@mp-lb/simplcode-contracts";
import { makeProviderFailure } from "@mp-lb/simplcode-provider-core/server/failure";
import type { TurnStartRunControls } from "../turnStartRunControls.ts";
import type { StartingRun } from "./turnStartState.ts";

/** Fails a run whose message is too long to send. Returns whether it settled the run. */
export const makeSettleOversizedMessage = (ctx: TurnStartRunControls) => {
  const { settleRunBeforeStart } = ctx;
  return Effect.fnUntraced(function* (starting: StartingRun) {
    const { projection, run, rootNode, attempt, providerThread, providerMessage } = starting;
    if (providerMessage.text.length > PROVIDER_SEND_TURN_MAX_INPUT_CHARS) {
      yield* settleRunBeforeStart({
        run,
        rootNode,
        attempt,
        turnItems: projection.turnItems,
        signal: "input-too-long",
        status: "failed",
        now: yield* DateTime.now,
        providerInstanceId: run.providerInstanceId,
        itemProviderThreadId: providerThread.id,
        item: {
          type: "error",
          title: "Message is too long",
          failure: makeProviderFailure({
            class: "validation_error",
            message: `Message exceeds ${PROVIDER_SEND_TURN_MAX_INPUT_CHARS.toLocaleString("en-US")} characters. Shorten it and try again.`,
          }),
        },
      });
      return true;
    }
    return false;
  });
};
