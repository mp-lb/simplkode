import * as Schema from "effect/Schema";

/** A moment in time as an ISO 8601 string in UTC, such as `2026-11-30T09:00:00.000Z`. */
export const UtcTimestamp = Schema.String.check(
  Schema.makeFilter((value) =>
    /Z$/.test(value) && !Number.isNaN(Date.parse(value))
      ? undefined
      : "expected an ISO 8601 timestamp in UTC",
  ),
);
export type UtcTimestamp = typeof UtcTimestamp.Type;
