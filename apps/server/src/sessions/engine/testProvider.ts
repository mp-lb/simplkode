import type { ProviderId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import * as ProviderInstanceRegistry from "../../provider/ProviderInstanceRegistry.ts";
import { toInstanceId } from "../translate/providerIds.ts";
import { checkProvider } from "./checkProvider.ts";

/**
 * Tests provider `id` as fully as it can without a prompt: checks it again,
 * and loads its models where it can (for Antigravity, that starts a session
 * with no prompt, which is how it learns it's signed in). Gives how it then
 * stands, with why its models couldn't be loaded as its message.
 */
export const testProvider = (id: ProviderId) =>
  Effect.gen(function* () {
    yield* checkProvider(id);
    const instances = yield* ProviderInstanceRegistry.ProviderInstanceRegistry;
    const instance = yield* instances.getInstance(toInstanceId(id));
    const refreshFailure =
      instance?.refreshModels === undefined
        ? null
        : yield* instance.refreshModels().pipe(
            Effect.as(null),
            Effect.catch((error) => Effect.succeed(error.detail)),
          );
    const state = yield* checkProvider(id);
    return state.ready || refreshFailure === null ? state : { ...state, message: refreshFailure };
  });
