import * as SecretResolverCore from "@mp-lb/simplcode-secret-provider-core/server/SecretResolver";
import type { ServerSettings } from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as Settings from "../serverSettings.ts";

export const layer = Layer.unwrap(
  Effect.gen(function* () {
    const serverSettings = yield* Settings.ServerSettingsService;
    return SecretResolverCore.layer({
      // Simplcode ships no external secret providers (1Password and the like).
      drivers: [],
      secretProviders: serverSettings.getSettings.pipe(
        Effect.map((settings) => settings.secretProviders),
        Effect.orElseSucceed((): ServerSettings["secretProviders"] => ({})),
      ),
    });
  }),
);
