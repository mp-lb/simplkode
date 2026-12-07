import type { RemoteState } from "@mp-lb/simplcode-core"

/** What the computer's link to the relay means, for the person at it. */
export const remoteStatusText: Record<RemoteState["status"], string> = {
  off: "Off",
  connecting: "Connecting…",
  waiting: "On. Waiting for your phone",
  connected: "Your phone is connected",
  replaced: "Another computer on your account took over",
  unauthorized: "Your account was refused. Sign in again",
  closed: "Stopped",
}
