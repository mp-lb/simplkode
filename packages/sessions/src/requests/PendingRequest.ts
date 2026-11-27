import * as Schema from "effect/Schema";
import { ApprovalRequest } from "./ApprovalRequest.ts";
import { QuestionRequest } from "./QuestionRequest.ts";

/** Something the agent is waiting on the user for. */
export const PendingRequest = Schema.Union([ApprovalRequest, QuestionRequest]);
export type PendingRequest = typeof PendingRequest.Type;
