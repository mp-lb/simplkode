import type { Provider } from "@mp-lb/simplcode-sessions";
import { WS_METHODS } from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { toProvider } from "../translate/toProvider.ts";
import { batchWithin } from "./batchWithin.ts";

/** The providers on this machine, re-sent when the engine's view of them changes. */
export const watchProviders = (
  deps: SessionsDeps,
): Stream.Stream<ReadonlyArray<Provider>> =>
  deps.engine(WS_METHODS.subscribeServerConfig, {}).pipe(
    batchWithin,
    Stream.mapEffect(() => deps.engine(WS_METHODS.serverGetConfig, {})),
    Stream.map((config) =>
      config.providers.flatMap((provider): Provider[] => {
        const ours = toProvider(provider);
        return ours === null ? [] : [ours];
      }),
    ),
    Stream.changesWith((a, b) => JSON.stringify(a) === JSON.stringify(b)),
    Stream.orDie,
    Stream.tapCause(Effect.logError),
  );
