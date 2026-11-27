import * as Schema from "effect/Schema";
import { ProviderId } from "./ProviderId.ts";

/** The provider that runs a session, and the model it uses. */
export const ModelChoice = Schema.Struct({
  provider: ProviderId,
  model: Schema.NonEmptyString,
});
export type ModelChoice = typeof ModelChoice.Type;
