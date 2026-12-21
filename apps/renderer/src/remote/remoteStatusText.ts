import type { FleetState } from "@mp-lb/simplkode-app"

/** What this computer's link to the relay means, for the person at it. */
export const remoteStatusText: Record<FleetState["relay"], string> = {
  off: "Off",
  connecting: "Connecting…",
  connected: "Connected to your network",
  replaced: "This computer connected again from elsewhere",
  unauthorized: "Your account was refused. Sign in again",
  closed: "Stopped",
}
