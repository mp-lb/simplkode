import * as Schema from "effect/Schema";

export const NativeGoal = Schema.NullOr(
  Schema.Struct({
    objective: Schema.NonEmptyString,
    status: Schema.Literals(["active", "paused", "complete"]),
    rounds: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
    reason: Schema.optional(Schema.String),
  }),
);

export const decodeGoal = Schema.decodeUnknownEffect(NativeGoal);

export const NativeTodoList = Schema.Struct({
  todos: Schema.Array(
    Schema.Struct({
      content: Schema.String,
      status: Schema.Literals(["pending", "in_progress", "completed", "cancelled"]),
    }),
  ),
});

export const isNativeTodoList = Schema.is(NativeTodoList);
