import type { SessionStatus } from "@mp-lb/simplcode-sessions";
import { busyStatuses } from "./busyStatuses.ts";

/** A session's status from its run status and whether it waits on the user. */
export const toSessionStatus = (
  runStatus: string,
  waitsOnUser: boolean,
): SessionStatus =>
  waitsOnUser ? "waiting" : busyStatuses.has(runStatus) ? "running" : "idle";
