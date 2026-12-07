import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as ProviderHost from "@mp-lb/simplkode-provider-core/server/ProviderHost";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/**
 * Where an instance keeps the user's API key: the host's credential store,
 * never settings, logs or chats. Failures to read count as no key.
 */
export const makeApiKeyStore = Effect.fn("QuickChat.makeApiKeyStore")(
  function* (driverKind: string, instanceId: string) {
    const host = yield* ProviderHost.ProviderHost;

    const credentials = yield* host.credentials(
      `quickchat-${driverKind}`,
      instanceId,
    );

    return {
      binding: credentials.binding,
      get: credentials.get.pipe(
        Effect.map(Option.map((bytes) => decoder.decode(bytes).trim())),
        Effect.map(Option.filter((key) => key !== "")),
        Effect.orElseSucceed(() => Option.none<string>()),
      ),
      set: (key: string) => credentials.set(encoder.encode(key.trim())),
      remove: credentials.remove,
    };
  },
);

export type ApiKeyStore = Effect.Success<ReturnType<typeof makeApiKeyStore>>;
