import type { Provider } from "@mp-lb/simplcode-sessions";
import type { ServerProvider } from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { toProvider } from "../translate/toProvider.ts";

const toProviders = (providers: ReadonlyArray<ServerProvider>) =>
  providers.flatMap((provider): Provider[] => {
    const ours = toProvider(provider);
    return ours === null ? [] : [ours];
  });

/** The providers on this machine, re-sent when the engine's view of them changes. */
export const watchProviders = (
  deps: SessionsDeps,
): Stream.Stream<ReadonlyArray<Provider>> =>
  Stream.fromEffect(deps.engine.providers).pipe(
    Stream.concat(deps.engine.providerChanges),
    Stream.map(toProviders),
    Stream.changesWith((a, b) => JSON.stringify(a) === JSON.stringify(b)),
    Stream.tapCause(Effect.logError),
  );
