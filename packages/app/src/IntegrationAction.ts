import * as Schema from "effect/Schema";

/**
 * What the integration center can do with an integration: install it, sign
 * in or out of it, or test that Simplcode can use it.
 */
export const IntegrationAction = Schema.Literals([
  "install",
  "signIn",
  "signOut",
  "test",
]);
export type IntegrationAction = typeof IntegrationAction.Type;
