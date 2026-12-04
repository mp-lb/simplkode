import type * as Effect from "effect/Effect";
import type { makeEngine } from "../../sessions/engine/makeEngine.ts";

/** The engine operations the integration center uses. */
export type IntegrationEngine = Pick<
  Effect.Success<typeof makeEngine>,
  "providerStates" | "checkProvider" | "testProvider" | "signInProvider" | "signOutProvider"
>;
