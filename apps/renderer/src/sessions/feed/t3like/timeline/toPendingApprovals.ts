import { RuntimeRequestId } from "@mp-lb/simplkode-contracts"
import type { FeedState, PendingRequest } from "@mp-lb/simplkode-sessions"
import * as DateTime from "effect/DateTime"
import type { PendingApproval } from "../session-logic"

/**
 * The approvals the session waits on, as T3's `derivePendingThreadRequests`
 * builds them, from the transcript's pending requests (T3 reads its thread's
 * runtime requests) and their approval turn items.
 */
export function toPendingApprovals(
  feed: FeedState,
  requests: ReadonlyArray<PendingRequest>
): PendingApproval[] {
  return requests.flatMap((request) => {
    if (request.type !== "approval") return []
    const requestId = RuntimeRequestId.make(request.id)
    const item = feed.visibleTurnItems.findLast(
      ({ item }) =>
        item.type === "approval_request" && item.requestId === requestId
    )?.item
    if (item?.type !== "approval_request") return []

    return [
      {
        requestId,
        requestKind: item.requestKind,
        createdAt: DateTime.formatIso(item.startedAt ?? item.updatedAt),
        ...(item.prompt ? { detail: item.prompt } : {}),
        ...(item.reason ? { reason: item.reason } : {}),
        ...(item.fullAccessOverride
          ? { fullAccessOverride: item.fullAccessOverride }
          : {}),
        ...(item.appName ? { appName: item.appName } : {}),
        ...(item.options !== undefined ? { options: item.options } : {}),
        responseCapability: "live" as const,
      },
    ]
  })
}
