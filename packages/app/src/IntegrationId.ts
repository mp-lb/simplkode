import * as Schema from "effect/Schema";

/**
 * Identifies one integration: something outside simplkode it helps you
 * install and connect, such as the `claude` agent or the `openai` quick chat
 * provider. Each id needs a driver (see `IntegrationDriver` in
 * integration-core); a provider's is its provider id.
 */
export const IntegrationId = Schema.Literals([
  "claude",
  "codex",
  "opencode",
  "antigravity",
  "openai",
  "anthropic",
  "openrouter",
]);
export type IntegrationId = typeof IntegrationId.Type;
