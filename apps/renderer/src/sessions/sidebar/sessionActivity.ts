import type { Session } from "@mp-lb/simplkode-sessions"

/** The section and the row animation must agree, including while a lock is queued. */
export function sessionActivity(
  status: Session["status"],
  waitsForLock: boolean
): "working" | "waiting" | "idle" {
  if (status === "running") return "working"
  if (status === "waiting" || status === "failed") return "idle"
  return status === "background" || waitsForLock ? "waiting" : "idle"
}
