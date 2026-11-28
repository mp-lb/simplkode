import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import * as ProviderRegistry from "../../provider/ProviderRegistry.ts";

/** Emits the providers whenever the engine's view of them changes. */
export const providerChanges = Stream.unwrap(
  Effect.map(
    ProviderRegistry.ProviderRegistry,
    (registry) => registry.streamChanges,
  ),
);
