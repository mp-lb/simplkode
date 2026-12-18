import * as Schema from "effect/Schema";

const SettingValue = Schema.Union([Schema.NonEmptyString, Schema.Boolean]);

const ModelSetting = Schema.Struct({
  id: Schema.NonEmptyString,
  label: Schema.String,
  summary: Schema.optional(Schema.Literals(["reasoning", "speed"])),
  inherited: Schema.optional(SettingValue),
  choices: Schema.Array(
    Schema.Struct({
      value: SettingValue,
      label: Schema.String,
      description: Schema.optional(Schema.String),
    }),
  ),
});

/** A model a provider offers. */
export const Model = Schema.Struct({
  id: Schema.NonEmptyString,
  name: Schema.String,
  isDefault: Schema.Boolean,
  settings: Schema.optional(Schema.Array(ModelSetting)),
});
export type Model = typeof Model.Type;
