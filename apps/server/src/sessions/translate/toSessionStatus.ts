import type { SessionStatus } from "@mp-lb/simplcode-sessions";
import { busyStatuses } from "./busyStatuses.ts";

/**
 * A session's status from its latest run's status (or `idle` with none) and
 * whether it waits on the user.
 */
export const toSessionStatus = (
  runStatus: string,
  waitsOnUser: boolean,
): SessionStatus =>
  waitsOnUser
    ? "waiting"
    : busyStatuses.has(runStatus)
      ? "running"
      : runStatus === "failed"
        ? "failed"
        : "idle";
