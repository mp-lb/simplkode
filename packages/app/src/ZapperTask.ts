import * as Schema from "effect/Schema";

/** One named parameter for a Zapper task. */
export const ZapperTaskParam = Schema.Struct({
  name: Schema.String,
  desc: Schema.optional(Schema.String),
  required: Schema.optional(Schema.Boolean),
  default: Schema.optional(Schema.String),
});
export type ZapperTaskParam = typeof ZapperTaskParam.Type;

/** One runnable task from a repo's Zapper config. */
export const ZapperTask = Schema.Struct({
  name: Schema.String,
  desc: Schema.optional(Schema.String),
  params: Schema.optional(Schema.Array(ZapperTaskParam)),
});
export type ZapperTask = typeof ZapperTask.Type;
