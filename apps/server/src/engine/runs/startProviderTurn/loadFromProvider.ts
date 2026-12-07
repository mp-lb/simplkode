import * as Effect from "effect/Effect";
import type * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import type { ProviderThread } from "@mp-lb/simplkode-contracts";
import type { SettleStartFailure } from "./settleStartFailure.ts";
import type { StartingRun } from "./turnStartState.ts";

/**
 * Runs a provider thread load. A failure fails the start when it will retry, and otherwise
 * settles the run and returns undefined.
 */
export const makeLoadFromProvider = (settleStartFailure: SettleStartFailure) =>
  Effect.fn("ProviderTurnStartService.loadFromProvider")(function* (
    starting: StartingRun,
    load: Effect.Effect<ProviderThread, ProviderAdapter.ProviderAdapterError>,
  ) {
    const { input } = starting;
    const loaded = yield* Effect.result(load);
    if (loaded._tag === "Success") return loaded.success;
    if (input.willRetry === true) {
      return yield* loaded.failure;
    }
    yield* settleStartFailure(starting, {
      signal: "provider-thread-load-failure",
      title: "Provider turn failed to start",
      error: loaded.failure,
    });
    return undefined;
  });

export type LoadFromProvider = ReturnType<typeof makeLoadFromProvider>;
