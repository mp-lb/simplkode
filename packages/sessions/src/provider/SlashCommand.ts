import * as Schema from "effect/Schema";

/** A slash command a provider accepts at the start of a message, such as `/compact`. */
export const SlashCommand = Schema.Struct({
  name: Schema.NonEmptyString,
  description: Schema.NullOr(Schema.String),
  hint: Schema.NullOr(Schema.String),
});
export type SlashCommand = typeof SlashCommand.Type;
