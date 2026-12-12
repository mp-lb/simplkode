import type { PendingRuntimeRequestSummary } from "@mp-lb/simplkode-contracts";
import { waitsOnUserKinds } from "./waitsOnUserKinds.ts";

/**
 * Whether a thread's pending request holds its agent until the user answers.
 * A question that outlived its agent process (the server restarted while it
 * was open) doesn't: nothing can answer it any more, so the transcript leaves
 * it out (`toPendingRequests`), and later runs work past it. Older servers
 * don't say whether a request blocks; those do.
 */
export const waitsOnUser = (
  request: PendingRuntimeRequestSummary | null,
): boolean =>
  request !== null &&
  request.blocking !== false &&
  waitsOnUserKinds.has(request.kind);
