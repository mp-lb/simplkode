import type { SessionStatus } from "@mp-lb/simplkode-sessions";
import { busyStatuses } from "./busyStatuses.ts";

/**
 * A session's status from its latest run's status (or `idle` with none),
 * whether it waits on the user and whether it waits on background work it
 * started.
 */
export const toSessionStatus = (
  runStatus: string,
  waitsOnUser: boolean,
  waitsOnBackgroundWork: boolean,
): SessionStatus =>
  waitsOnUser
    ? "waiting"
    : busyStatuses.has(runStatus)
      ? "running"
      : runStatus === "failed"
        ? "failed"
        : waitsOnBackgroundWork
          ? "background"
          : "idle";
