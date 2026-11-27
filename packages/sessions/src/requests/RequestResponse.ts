import * as Schema from "effect/Schema";
import { ApprovalDecision } from "./ApprovalDecision.ts";

/** The user's answer to a pending request; its type matches the request's. */
export const RequestResponse = Schema.Union([
  Schema.Struct({
    type: Schema.Literal("approval"),
    decision: ApprovalDecision,
  }),
  Schema.Struct({
    type: Schema.Literal("questions"),
    /** Chosen option labels or typed answers, by question id. */
    answers: Schema.Record(Schema.String, Schema.Array(Schema.String)),
  }),
]);
export type RequestResponse = typeof RequestResponse.Type;
