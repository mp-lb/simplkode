import type { ProviderApprovalOption } from "@mp-lb/simplcode-contracts"

/** The answers offered when the agent doesn't list its own (as in T3 Code). */
export const defaultApprovalOptions: ReadonlyArray<ProviderApprovalOption> = [
  { decision: "decline", label: "Decline" },
  { decision: "acceptForSession", label: "Always allow this session" },
  { decision: "accept", label: "Approve" },
]
