import {
  type QuickChatProvider,
  QuickChatError,
  type QuickChatProviderId,
} from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as SubscriptionRef from "effect/SubscriptionRef";
import type { ServerSecretStore } from "../../auth/ServerSecretStore.ts";
import { quickChatDrivers } from "./drivers/quickChatDrivers.ts";
import { listProviderModels } from "./listProviderModels.ts";
import { quickChatKeyName } from "./quickChatKeyName.ts";

const ids = Object.keys(quickChatDrivers) as QuickChatProviderId[];

/**
 * The quick chat providers and the user's keys for them, kept in the
 * server's secret store. Saved keys list their models when the server
 * starts, in the background.
 */
export const makeQuickChatProviders = (
  secrets: ServerSecretStore["Service"],
) =>
  Effect.gen(function* () {
    const current = yield* SubscriptionRef.make<ReadonlyArray<QuickChatProvider>>(
      ids.map((id) => ({
        id,
        name: quickChatDrivers[id].name,
        hasKey: false,
        models: [],
        error: null,
      })),
    );

    const setProvider = (
      id: QuickChatProviderId,
      change: Partial<QuickChatProvider>,
    ) =>
      SubscriptionRef.update(current, (providers) =>
        providers.map((provider) =>
          provider.id === id ? { ...provider, ...change } : provider,
        ),
      );

    const readKey = (id: QuickChatProviderId) =>
      secrets.get(quickChatKeyName(id)).pipe(
        Effect.map(Option.map((bytes) => new TextDecoder().decode(bytes))),
        Effect.orElseSucceed(() => Option.none<string>()),
      );

    // Saved keys list their models without holding up the server.
    yield* Effect.forkDetach(
      Effect.forEach(
        ids,
        (id) =>
          Effect.gen(function* () {
            const key = yield* readKey(id);
            if (Option.isNone(key)) return;
            yield* setProvider(id, { hasKey: true });
            const models = yield* listProviderModels(
              quickChatDrivers[id],
              key.value,
            ).pipe(Effect.result);
            yield* models._tag === "Success"
              ? setProvider(id, { models: models.success, error: null })
              : setProvider(id, { error: models.failure.message });
          }),
        { concurrency: "unbounded", discard: true },
      ),
    );

    return {
      changes: SubscriptionRef.changes(current),
      /** A provider's key, or `no_key` when none is saved. */
      key: (id: QuickChatProviderId) =>
        Effect.flatMap(readKey(id), (key) =>
          Option.isSome(key)
            ? Effect.succeed(key.value)
            : Effect.fail(
                new QuickChatError({
                  reason: "no_key",
                  message: `Add an API key for ${quickChatDrivers[id].name} in Integrations first.`,
                }),
              ),
        ),
      /** Saves a key once the provider lists its models with it; null removes it. */
      setKey: (id: QuickChatProviderId, key: string | null) =>
        Effect.gen(function* () {
          const name = quickChatKeyName(id);
          const failed = () =>
            new QuickChatError({
              reason: "failed",
              message: "Couldn't save the key on this machine.",
            });

          if (key === null) {
            yield* secrets.remove(name).pipe(
              Effect.tapError((cause) =>
                Effect.logWarning("Couldn't remove a quick chat key", cause),
              ),
              Effect.mapError(failed),
            );
            yield* setProvider(id, { hasKey: false, models: [], error: null });
            return;
          }

          const trimmed = key.trim();
          const models = yield* listProviderModels(quickChatDrivers[id], trimmed);
          yield* secrets
            .set(name, new TextEncoder().encode(trimmed))
            .pipe(
              Effect.tapError((cause) =>
                Effect.logWarning("Couldn't save a quick chat key", cause),
              ),
              Effect.mapError(failed),
            );
          yield* setProvider(id, { hasKey: true, models, error: null });
        }),
    };
  });

export type QuickChatProviders = Effect.Success<
  ReturnType<typeof makeQuickChatProviders>
>;
