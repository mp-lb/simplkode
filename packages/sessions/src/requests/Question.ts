import * as Schema from "effect/Schema";

/** One question the agent asks, usually multiple choice. */
export const Question = Schema.Struct({
  id: Schema.String,
  /** A short label, such as "Auth method". */
  header: Schema.String,
  question: Schema.String,
  options: Schema.Array(
    Schema.Struct({ label: Schema.String, description: Schema.String }),
  ),
  multiSelect: Schema.Boolean,
  /** Whether the user may type an answer of their own. */
  allowCustom: Schema.Boolean,
});
export type Question = typeof Question.Type;
