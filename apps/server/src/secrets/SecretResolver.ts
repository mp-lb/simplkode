import * as SecretResolverCore from "@mp-lb/simplkode-secret-provider-core/server/SecretResolver";
import type { ServerSettings } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as Settings from "../serverSettings.ts";

export const layer = Layer.unwrap(
  Effect.gen(function* () {
    const serverSettings = yield* Settings.ServerSettingsService;
    return SecretResolverCore.layer({
      // simplkode ships no external secret providers (1Password and the like).
      drivers: [],
      secretProviders: serverSettings.getSettings.pipe(
        Effect.map((settings) => settings.secretProviders),
        Effect.orElseSucceed((): ServerSettings["secretProviders"] => ({})),
      ),
    });
  }),
);
