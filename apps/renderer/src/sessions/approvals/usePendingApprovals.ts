import { derivePendingThreadRequests } from "@mp-lb/simplcode-client-runtime/state/thread-requests"
import { useMemo } from "react"
import { derivePendingApprovals, type PendingApproval } from "~/session-logic"

const noApprovals: PendingApproval[] = []

/** The session's approval requests still waiting for an answer, oldest first. */
export function usePendingApprovals(
  projection: Parameters<typeof derivePendingThreadRequests>[0] | undefined
): PendingApproval[] {
  return useMemo(() => {
    if (!projection) return noApprovals

    const { approvals } = derivePendingThreadRequests(projection)

    return approvals.length === 0
      ? noApprovals
      : derivePendingApprovals(approvals)
  }, [projection])
}
