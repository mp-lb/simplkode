import type { ProviderId } from "@mp-lb/simplkode-sessions";
import * as Stream from "effect/Stream";
import * as Effect from "effect/Effect";
import * as ProviderRegistry from "../../provider/ProviderRegistry.ts";
import { providerState } from "./providerState.ts";

/**
 * A function giving how each provider stands, now and whenever the engine's
 * view of them changes.
 */
export const providerStates = Stream.unwrap(
  Effect.map(ProviderRegistry.ProviderRegistry, (registry) =>
    Stream.concat(Stream.fromEffect(registry.getProviders), registry.streamChanges),
  ),
).pipe(Stream.map((providers) => (id: ProviderId) => providerState(providers, id)));
