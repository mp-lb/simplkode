import { IntegrationFailed } from "@mp-lb/simplcode-integration-core";
import type { ProviderId } from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";
import * as ProviderAuthService from "../../provider/ProviderAuthService.ts";
import { toInstanceId } from "../translate/providerIds.ts";

/** Signs out of provider `id` with the engine's own sign-out, for a provider that has one. */
export const signOutProvider = (id: ProviderId) =>
  Effect.gen(function* () {
    const auth = yield* ProviderAuthService.ProviderAuthService;
    yield* auth
      .logout({ instanceId: toInstanceId(id) })
      .pipe(Effect.mapError((error) => new IntegrationFailed({ message: error.detail })));
  });
