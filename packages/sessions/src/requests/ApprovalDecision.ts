import * as Schema from "effect/Schema";

/**
 * - `allow`: just this once;
 * - `allow_session`: and the same again for the rest of the session;
 * - `allow_always`: and the same again in every session;
 * - `deny`: refuse; the agent carries on without it.
 */
export const ApprovalDecision = Schema.Literals([
  "allow",
  "allow_session",
  "allow_always",
  "deny",
]);
export type ApprovalDecision = typeof ApprovalDecision.Type;
