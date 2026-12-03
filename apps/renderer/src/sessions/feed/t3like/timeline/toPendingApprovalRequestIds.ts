import { RuntimeRequestId } from "@mp-lb/simplcode-contracts"
import type { PendingRequest } from "@mp-lb/simplcode-sessions"

/** The approvals the session waits on, by the engine's request ids. */
export function toPendingApprovalRequestIds(
  requests: ReadonlyArray<PendingRequest>
): ReadonlySet<RuntimeRequestId> {
  return new Set(
    requests.flatMap((request) =>
      request.type === "approval" ? [RuntimeRequestId.make(request.id)] : []
    )
  )
}
