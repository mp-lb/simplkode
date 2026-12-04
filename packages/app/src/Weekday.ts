import * as Schema from "effect/Schema";

/** A day of the week, as `Date.getDay()` numbers it: 0 is Sunday. */
export const Weekday = Schema.Int.check(
  Schema.isBetween({ minimum: 0, maximum: 6 }),
);
export type Weekday = typeof Weekday.Type;
