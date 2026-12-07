import {
  ProviderInstanceId,
  ProviderSetupError,
} from "@mp-lb/simplkode-contracts";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as ProviderAuthFlow from "@mp-lb/simplkode-provider-core/server/providerAuthFlow";
import type { ModelApi } from "../api/ModelApi.ts";
import type { ApiKeyStore } from "./apiKeyStore.ts";
import { API_KEY_FIELD, checkNewKey } from "./checkNewKey.ts";
import type { QuickChatStatus } from "./status.ts";

const METHOD_ID = "api-key";

/**
 * Signing in is saving an API key: the engine's sign-in asks for it (a
 * secret field), the key is checked by listing models with it, and saved in
 * the host's credential store. A key the provider turns down is said and
 * asked for again. Signing out removes it.
 */
export const makeQuickChatAuth = Effect.fn("QuickChat.makeAuth")(
  function* (input: {
    readonly api: ModelApi;
    readonly instanceId: string;
    readonly keys: ApiKeyStore;
    readonly status: QuickChatStatus;
  }) {
    const { api, instanceId, keys, status } = input;

    const keyStoreFailed = (operation: string, cause: unknown) =>
      new ProviderSetupError({
        instanceId: ProviderInstanceId.make(instanceId),
        operation,
        detail: `The ${api.name} API key couldn't be saved. Try again.`,
        cause,
      });

    return yield* ProviderAuthFlow.make({
      instanceId: ProviderInstanceId.make(instanceId),
      credentialBinding: keys.binding,
      methods: Effect.succeed([
        {
          id: METHOD_ID,
          name: "API key",
          description: `Your ${api.name} API key.`,
          type: "credentials",
        },
      ]),
      authenticate: (_methodId, context) =>
        Effect.gen(function* () {
          const saved = yield* Deferred.make<void>();
          yield* context.setInteraction(
            {
              type: "credentials",
              id: METHOD_ID,
              fields: [
                {
                  name: API_KEY_FIELD,
                  label: `${api.name} API key`,
                  secret: true,
                },
              ],
            },
            (response) =>
              checkNewKey(api, instanceId, response).pipe(
                Effect.flatMap((key) =>
                  keys
                    .set(key)
                    .pipe(
                      Effect.mapError((cause) =>
                        keyStoreFailed("respond", cause),
                      ),
                    ),
                ),
                Effect.andThen(Deferred.succeed(saved, undefined)),
                Effect.asVoid,
              ),
          );

          yield* Deferred.await(saved);
          yield* context.verifying;
          yield* status.refresh;
        }),
      logout: keys.remove.pipe(
        Effect.mapError((cause) => keyStoreFailed("logout", cause)),
        Effect.andThen(status.refresh),
        Effect.as(`Removed the ${api.name} API key.`),
      ),
    });
  },
);
