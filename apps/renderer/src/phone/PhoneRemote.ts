import type { EndpointStatus } from "@mp-lb/simplcode-remote-protocol"
import type { SessionsConnection } from "../server/SessionsConnection"

/** The phone's end of a pairing: its link to the computer through the relay. */
export type PhoneRemote = {
  readonly status: () => EndpointStatus
  /** Calls `listener` when the status changes; returns how to stop. */
  readonly onStatus: (listener: () => void) => () => void
  /** The window's own clients, dialling through the bridge. */
  readonly connect: () => Promise<SessionsConnection>
  /** Disconnects for good. */
  readonly close: () => void
}
