import * as Schema from "effect/Schema";

/** A background job's id: a UUID the server gives it when it starts. */
export const JobId = Schema.String.check(Schema.isUUID()).pipe(
  Schema.brand("JobId"),
);
export type JobId = typeof JobId.Type;
