import * as Schema from "effect/Schema";

/** A model a provider offers. */
export const Model = Schema.Struct({
  id: Schema.NonEmptyString,
  name: Schema.String,
  isDefault: Schema.Boolean,
});
export type Model = typeof Model.Type;
