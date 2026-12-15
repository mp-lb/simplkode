import * as Schema from "effect/Schema";

/** Shared account allowances, optionally restricted to particular models. */
export const PlanUsage = Schema.Struct({
  plan: Schema.NullOr(Schema.String),
  checkedAt: Schema.String,
  windows: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      label: Schema.String,
      remaining: Schema.Number.check(
        Schema.isBetween({ minimum: 0, maximum: 100 }),
      ),
      resetsAt: Schema.NullOr(Schema.String),
      models: Schema.NullOr(Schema.Array(Schema.String)),
      extraSpend: Schema.Boolean,
    }),
  ),
});
export type PlanUsage = typeof PlanUsage.Type;
