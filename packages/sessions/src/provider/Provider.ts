import * as Schema from "effect/Schema";
import { Access } from "../session/Access.ts";
import { Model } from "./Model.ts";
import { ProviderId } from "./ProviderId.ts";

/** An agent provider installed on this machine, and what it can do. */
export const Provider = Schema.Struct({
  id: ProviderId,
  name: Schema.String,
  /** `unavailable` when it isn't installed or signed in; `message` says why. */
  status: Schema.Literals(["ready", "unavailable"]),
  message: Schema.NullOr(Schema.String),
  models: Schema.Array(Model),
  access: Schema.Array(Access),
});
export type Provider = typeof Provider.Type;
