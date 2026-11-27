import type {
  ApprovalDecision,
  ApprovalRequest,
} from "@mp-lb/simplcode-sessions";
import type { ProviderApprovalOption } from "@mp-lb/simplcode-contracts";
import { approvalDecisions } from "./approvalDecisions.ts";

// The answers offered when the agent doesn't list its own.
const defaults: ApprovalRequest["options"] = [
  { decision: "deny", label: "Decline", warning: null },
  {
    decision: "allow_session",
    label: "Always allow this session",
    warning: null,
  },
  { decision: "allow", label: "Approve", warning: null },
];

const ours = Object.fromEntries(
  Object.entries(approvalDecisions).map(([our, engine]) => [
    engine,
    our as ApprovalDecision,
  ]),
) as Partial<Record<string, ApprovalDecision>>;

/** The answers to offer for an approval, from the agent's own list when it has one. */
export const toApprovalOptions = (
  options: ReadonlyArray<ProviderApprovalOption> | undefined,
): ApprovalRequest["options"] =>
  options === undefined
    ? defaults
    : options.flatMap((option) => {
        const decision = ours[option.decision];
        return decision === undefined
          ? []
          : [
              {
                decision,
                label: option.label,
                warning: option.warning ?? null,
              },
            ];
      });
