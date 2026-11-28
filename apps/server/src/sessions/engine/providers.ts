import * as Effect from "effect/Effect";
import * as ProviderRegistry from "../../provider/ProviderRegistry.ts";

/** The engine's current view of the providers on this machine. */
export const providers = Effect.flatMap(
  ProviderRegistry.ProviderRegistry,
  (registry) => registry.getProviders,
);
