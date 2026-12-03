import * as Schema from "effect/Schema";

const SecretValue = Schema.Trim.check(Schema.isNonEmpty());

/**
 * The user's answer to a secret request card. The values go to the server
 * only: the agent gets owner-only files holding them, never the values, and
 * no transcript or feed ever shows them.
 * - `value`: a card with one input;
 * - `values`: a card with several inputs, one value per input name;
 * - `decline`: the user won't give it, and the agent carries on without it.
 */
export const SecretAnswer = Schema.Union([
  Schema.Struct({ type: Schema.Literal("save"), value: SecretValue }),
  Schema.Struct({
    type: Schema.Literal("save"),
    values: Schema.Record(Schema.String, SecretValue),
  }),
  Schema.Struct({ type: Schema.Literal("decline") }),
]);
export type SecretAnswer = typeof SecretAnswer.Type;
