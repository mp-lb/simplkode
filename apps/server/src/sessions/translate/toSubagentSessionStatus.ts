import type { SessionStatus } from "@mp-lb/simplcode-sessions";
import {
  isOrchestrationV2WorkActive,
  type OrchestrationV2Subagent,
} from "@mp-lb/simplcode-contracts";

/**
 * A harness's own subagent's session status, from its parent's record of the
 * task (it has no runs of its own) and whether it waits on the user.
 */
export const toSubagentSessionStatus = (
  taskStatus: OrchestrationV2Subagent["status"],
  waitsOnUser: boolean,
): SessionStatus =>
  waitsOnUser
    ? "waiting"
    : isOrchestrationV2WorkActive(taskStatus)
      ? "running"
      : "idle";
