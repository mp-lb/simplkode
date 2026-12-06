import { QuickChatError } from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import { KeyRejected } from "./drivers/KeyRejected.ts";
import type { QuickChatDriver } from "./drivers/QuickChatDriver.ts";

/** Lists a provider's models with a key, which also checks the key. */
export const listProviderModels = (driver: QuickChatDriver, key: string) =>
  Effect.tryPromise({
    try: (signal) => driver.listModels(key, signal),
    catch: (error) =>
      new QuickChatError({
        reason: error instanceof KeyRejected ? "invalid_key" : "failed",
        message:
          error instanceof Error
            ? error.message
            : `Couldn't reach ${driver.name}.`,
      }),
  });
