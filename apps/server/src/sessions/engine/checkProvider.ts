import type { ProviderId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import * as ProviderRegistry from "../../provider/ProviderRegistry.ts";
import { toInstanceId } from "../translate/providerIds.ts";
import { providerState } from "./providerState.ts";

/** Has the engine check provider `id` again (finding a CLI just installed, say), and gives how it stands. */
export const checkProvider = (id: ProviderId) =>
  Effect.gen(function* () {
    const registry = yield* ProviderRegistry.ProviderRegistry;
    const providers = yield* registry.refreshInstance(toInstanceId(id));
    return providerState(providers, id);
  });
