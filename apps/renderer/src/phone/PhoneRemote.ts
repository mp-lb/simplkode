import type { SessionsConnection } from "../server/SessionsConnection"
import type { TrackedCall } from "./callTracker"
import type { PhoneStatus } from "./PhoneStatus"

/** Something that happened on the phone's link, for Connection details. */
export type RemoteLogEntry = { readonly at: number; readonly text: string }

/** The phone's link to the computer, through the relay. */
export type PhoneRemote = {
  readonly relayUrl: string
  readonly status: () => PhoneStatus
  /** The latest events, oldest first. */
  readonly log: () => ReadonlyArray<RemoteLogEntry>
  /** The latest calls the clients made, with their timings, oldest first. */
  readonly calls: () => ReadonlyArray<TrackedCall>
  /** Calls `listener` when the status, log or calls change; returns how to stop. */
  readonly onChange: (listener: () => void) => () => void
  /** The window's own clients, dialling through the bridge. */
  readonly connect: () => Promise<SessionsConnection>
  /** Disconnects for good. */
  readonly close: () => void
}
