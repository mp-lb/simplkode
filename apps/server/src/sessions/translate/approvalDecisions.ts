import type { ApprovalDecision } from "@mp-lb/simplkode-sessions";
import type { ProviderApprovalDecision } from "@mp-lb/simplkode-contracts";

/** Our approval decisions and the engine's, both ways. */
export const approvalDecisions = {
  allow: "accept",
  allow_session: "acceptForSession",
  allow_always: "acceptAlways",
  deny: "decline",
} as const satisfies Record<ApprovalDecision, ProviderApprovalDecision>;
