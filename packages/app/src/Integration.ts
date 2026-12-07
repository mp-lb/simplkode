import * as Schema from "effect/Schema";
import { IntegrationId } from "./IntegrationId.ts";
import { IntegrationOffer } from "./IntegrationOffer.ts";

/** One integration, as the integration center shows it. */
export const Integration = Schema.Struct({
  id: IntegrationId,
  /**
   * What kind of provider it is: a coding agent, or a quick chat provider (a
   * model API the user brings their own key for).
   */
  kind: Schema.Literals(["agent", "quick_chat"]),
  name: Schema.String,
  /** A sentence on what it is, for the user. */
  description: Schema.String,
  installed: Schema.Boolean,
  /** The installed version, when it's known. */
  version: Schema.NullOr(Schema.String),
  /** Whether it's signed in; null when that isn't known yet, or it needs no sign-in. */
  signedIn: Schema.NullOr(Schema.Boolean),
  /** Whether simplkode can use it now, such as start chats with a provider. */
  ready: Schema.Boolean,
  /** What's wrong or missing, when it isn't ready. */
  message: Schema.NullOr(Schema.String),
  /** What can be done with it now, on this OS, the next step first. */
  offers: Schema.Array(IntegrationOffer),
});
export type Integration = typeof Integration.Type;
