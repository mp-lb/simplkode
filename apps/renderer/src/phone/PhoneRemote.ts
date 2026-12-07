import type { RefuseReason } from "@mp-lb/simplcode-remote-protocol"
import type { SessionsConnection } from "../server/SessionsConnection"
import type { TrackedCall } from "./callTracker"
import type { PhoneStatus } from "./PhoneStatus"

/** Something that happened on the phone's link, for Connection details. */
export type RemoteLogEntry = { readonly at: number; readonly text: string }

/** The phone's link to the computer: through the relay, end-to-end encrypted. */
export type PhoneRemote = {
  readonly relayUrl: string
  readonly status: () => PhoneStatus
  /** Why the PIN is needed again, while `needsPin`: refused, or null at first. */
  readonly pinProblem: () => RefuseReason | null
  /** Pairs with the computer's PIN; false if it isn't six digits. */
  readonly pair: (pin: string) => boolean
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
