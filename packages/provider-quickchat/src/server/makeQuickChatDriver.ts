import { ProviderDriverKind } from "@mp-lb/simplcode-contracts";
import type * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import {
  defaultProviderContinuationIdentity,
  type ProviderDriver,
  type ProviderInstance,
} from "@mp-lb/simplcode-provider-core/server/driver";
import { ProviderDriverError } from "@mp-lb/simplcode-provider-core/server/errors";
import * as ProviderHost from "@mp-lb/simplcode-provider-core/server/ProviderHost";
import type { ModelApi } from "../api/ModelApi.ts";
import { makeQuickChatAdapter } from "./adapter.ts";
import { makeApiKeyStore } from "./apiKeyStore.ts";
import { makeQuickChatAuth } from "./auth.ts";
import { QuickChatSettings } from "./settings.ts";
import { makeQuickChatStatus } from "./status.ts";
import { makeQuickChatTextGeneration } from "./textGeneration.ts";

export type QuickChatDriverEnv =
  | ProviderHost.ProviderHost
  | SecureRandom.SecureRandom;

const decodeSettings = Schema.decodeSync(QuickChatSettings);

/**
 * A quick chat provider's driver: a model API the user brings their own key
 * for, with no harness, tools or working folder. See
 * docs/internals/providers/quickchat.md.
 */
export const makeQuickChatDriver = (
  api: ModelApi,
): ProviderDriver<QuickChatSettings, QuickChatDriverEnv> => {
  const driverKind = ProviderDriverKind.make(api.id);
  return {
    driverKind,
    metadata: { displayName: api.name, supportsMultipleInstances: false },
    configSchema: QuickChatSettings,
    defaultConfig: () => decodeSettings({}),
    create: Effect.fn("QuickChatDriver.create")(function* ({
      instanceId,
      displayName,
      accentColor,
      enabled,
      config,
    }) {
      const host = yield* ProviderHost.ProviderHost;
      const settings = { ...config, enabled };
      const keys = yield* makeApiKeyStore(api.id, instanceId);

      const status = yield* makeQuickChatStatus({
        api,
        instanceId,
        settings,
        keys,
      }).pipe(
        Effect.mapError(
          (cause) =>
            new ProviderDriverError({
              driver: driverKind,
              instanceId,
              detail: `Could not prepare the ${api.name} provider status.`,
              cause,
            }),
        ),
      );

      const auth = yield* makeQuickChatAuth({ api, instanceId, keys, status });

      const refreshModels = () =>
        status.refresh.pipe(
          Effect.flatMap((snapshot) =>
            snapshot.status === "ready"
              ? Effect.void
              : Effect.fail(
                  new ProviderDriverError({
                    driver: driverKind,
                    instanceId,
                    detail: snapshot.message ?? `${api.name} isn't ready.`,
                  }),
                ),
          ),
        );

      return {
        instanceId,
        driverKind,
        continuationIdentity: defaultProviderContinuationIdentity({
          driverKind,
          instanceId,
        }),
        displayName,
        accentColor,
        enabled,
        snapshot: status,
        orchestrationAdapter: makeQuickChatAdapter({
          api,
          instanceId,
          keys,
          defaultCwd: host.paths.cwd,
        }),
        textGeneration: makeQuickChatTextGeneration(api, keys),
        auth,
        refreshModels,
      } satisfies ProviderInstance;
    }),
  };
};
