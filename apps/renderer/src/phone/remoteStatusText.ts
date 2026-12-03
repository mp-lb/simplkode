import type { EndpointStatus } from "@mp-lb/simplcode-remote-protocol"

/** What each connection status means, for the person holding the phone. */
export const remoteStatusText: Record<EndpointStatus, string> = {
  connecting: "Connecting to the relay…",
  waiting: "Waiting for your computer…",
  connected: "Connected",
  replaced: "Opened in another tab or browser. Reload to use it here.",
  closed: "Disconnected",
}
