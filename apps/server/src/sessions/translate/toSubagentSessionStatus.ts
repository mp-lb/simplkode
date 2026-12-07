import type { SessionStatus } from "@mp-lb/simplkode-sessions";
import { isWorkActive, type Subagent } from "@mp-lb/simplkode-contracts";

/**
 * A harness's own subagent's session status, from its parent's record of the
 * task (it has no runs of its own) and whether it waits on the user.
 */
export const toSubagentSessionStatus = (
  taskStatus: Subagent["status"],
  waitsOnUser: boolean,
): SessionStatus =>
  waitsOnUser ? "waiting" : isWorkActive(taskStatus) ? "running" : "idle";
