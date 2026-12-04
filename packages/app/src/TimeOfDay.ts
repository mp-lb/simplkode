import * as Schema from "effect/Schema";

/** A time of day on the local clock, as "HH:MM" (24-hour). */
export const TimeOfDay = Schema.String.check(
  Schema.isPattern(/^([01]\d|2[0-3]):[0-5]\d$/),
);
export type TimeOfDay = typeof TimeOfDay.Type;
