import * as Schema from "effect/Schema";
import { ApprovalDecision } from "./ApprovalDecision.ts";
import { RequestId } from "./RequestId.ts";

/** The agent wants permission to do something. */
export const ApprovalRequest = Schema.Struct({
  type: Schema.Literal("approval"),
  id: RequestId,
  /** One line, such as "Run this command?". */
  title: Schema.String,
  /** What it wants to do, such as the command; null when unknown. */
  detail: Schema.NullOr(Schema.String),
  /** The answers this provider accepts, in the order to show them. */
  options: Schema.Array(
    Schema.Struct({
      decision: ApprovalDecision,
      label: Schema.String,
      warning: Schema.NullOr(Schema.String),
    }),
  ),
});
export type ApprovalRequest = typeof ApprovalRequest.Type;
