import * as Schema from "effect/Schema";

/** Identifies something the agent asked the user. */
export const RequestId = Schema.NonEmptyString.pipe(Schema.brand("RequestId"));
export type RequestId = typeof RequestId.Type;
