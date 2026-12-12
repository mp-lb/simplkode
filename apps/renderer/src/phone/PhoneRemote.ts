import type { FleetMember } from "../fleet/FleetSource"
import type { SessionsConnection } from "../server/SessionsConnection"
import type { TrackedCall } from "./callTracker"
import type { PhoneStatus } from "./PhoneStatus"

/** Something that happened on the phone's link, for Connection details. */
export type RemoteLogEntry = { readonly at: number; readonly text: string }

/**
 * The phone in the fleet: through the relay, end-to-end encrypted with each
 * computer on the account.
 */
export type PhoneRemote = {
  readonly relayUrl: string
  readonly status: () => PhoneStatus
  /** The account's computers, with how the phone reaches each. */
  readonly computers: () => ReadonlyArray<FleetMember>
  /** The latest events, oldest first. */
  readonly log: () => ReadonlyArray<RemoteLogEntry>
  /** The latest calls the clients made, with their timings, oldest first. */
  readonly calls: () => ReadonlyArray<TrackedCall>
  /** Calls `listener` when anything above changes; returns how to stop. */
  readonly onChange: (listener: () => void) => () => void
  /** The window's own clients, across the computers. */
  readonly connection: SessionsConnection
  /** Disconnects for good. */
  readonly close: () => void
}
