import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

/** Optional integrations that the user explicitly turns on. */
export const IntegrationSettings = Schema.Struct({
  zapper: Schema.Boolean.pipe(
    Schema.withDecodingDefault(Effect.succeed(false)),
  ),
});
export type IntegrationSettings = typeof IntegrationSettings.Type;

export const DEFAULT_INTEGRATION_SETTINGS: IntegrationSettings = {
  zapper: false,
};
