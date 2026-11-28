import * as Schema from "effect/Schema";

/** Identifies an agent provider, such as `claude` or `opencode`. */
export const ProviderId = Schema.NonEmptyString.pipe(
  Schema.brand("ProviderId"),
);
export type ProviderId = typeof ProviderId.Type;
