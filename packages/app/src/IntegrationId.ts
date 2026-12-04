import * as Schema from "effect/Schema";

/**
 * Identifies one integration: something outside Simplcode it helps you
 * install and connect, such as the `claude` agent. Each id needs a driver
 * (see `IntegrationDriver` in integration-core).
 */
export const IntegrationId = Schema.Literals([
  "claude",
  "opencode",
  "antigravity",
]);
export type IntegrationId = typeof IntegrationId.Type;
