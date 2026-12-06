import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

/**
 * The optional integrations, and whether each is on. They only show or hide
 * what they add to the app. Git is on unless turned off; the rest are off
 * until turned on.
 */
export const IntegrationSettings = Schema.Struct({
  git: Schema.Boolean.pipe(Schema.withDecodingDefault(Effect.succeed(true))),
  zapper: Schema.Boolean.pipe(
    Schema.withDecodingDefault(Effect.succeed(false)),
  ),
});
export type IntegrationSettings = typeof IntegrationSettings.Type;

export const DEFAULT_INTEGRATION_SETTINGS: IntegrationSettings = {
  git: true,
  zapper: false,
};
