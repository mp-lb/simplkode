import type { EndpointStatus } from "@mp-lb/simplcode-remote-protocol"
import type { SessionsConnection } from "../server/SessionsConnection"

/** Something that happened on the phone's link, for Connection details. */
export type RemoteLogEntry = { readonly at: number; readonly text: string }

/** The phone's link to the computer, through the relay. */
export type PhoneRemote = {
  readonly relayUrl: string
  readonly status: () => EndpointStatus
  /** The latest events, oldest first. */
  readonly log: () => ReadonlyArray<RemoteLogEntry>
  /** Calls `listener` when the status or log changes; returns how to stop. */
  readonly onChange: (listener: () => void) => () => void
  /** The window's own clients, dialling through the bridge. */
  readonly connect: () => Promise<SessionsConnection>
  /** Disconnects for good. */
  readonly close: () => void
}
