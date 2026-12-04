import * as Schema from "effect/Schema";
import { IntegrationAction } from "./IntegrationAction.ts";

/** An action the integration center offers for an integration now, with its button's text. */
export const IntegrationOffer = Schema.Struct({
  action: IntegrationAction,
  label: Schema.String,
});
export type IntegrationOffer = typeof IntegrationOffer.Type;
