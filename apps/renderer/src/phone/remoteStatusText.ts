import type { EndpointStatus } from "@mp-lb/simplcode-remote-protocol"

/** What each connection status means, for the person holding the phone. */
export const remoteStatusText: Record<EndpointStatus, string> = {
  connecting: "Connecting to the relay…",
  waiting: "Waiting for your computer. Turn on remote control in Simplcode.",
  connected: "Connected",
  replaced: "Replaced by another connection. Reload to use it here.",
  unauthorized: "Your account was refused. Sign out and in again.",
  closed: "Disconnected",
}
