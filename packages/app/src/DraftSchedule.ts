import * as Schema from "effect/Schema";
import { TimeOfDay } from "./TimeOfDay.ts";
import { Weekday } from "./Weekday.ts";

/**
 * When a scheduled draft comes due again. Times are on the local clock, so
 * "Monday 9:00" stays 9:00 across daylight saving and travel.
 */
export const DraftSchedule = Schema.Union([
  /** Every so many hours or days since it was last launched. */
  Schema.Struct({
    type: Schema.tag("interval"),
    every: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
    unit: Schema.Literals(["hours", "days"]),
  }),
  /** On the picked days of every week, at a time. */
  Schema.Struct({
    type: Schema.tag("weekly"),
    days: Schema.Array(Weekday).check(Schema.isMinLength(1)),
    time: TimeOfDay,
  }),
  /** On a day of every month (the last day in shorter months), at a time. */
  Schema.Struct({
    type: Schema.tag("monthly"),
    day: Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 31 })),
    time: TimeOfDay,
  }),
]);
export type DraftSchedule = typeof DraftSchedule.Type;
