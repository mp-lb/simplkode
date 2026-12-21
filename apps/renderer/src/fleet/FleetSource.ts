import type { FleetComputer, FleetComputerState } from "@mp-lb/simplkode-app"
import type { SessionsConnection } from "../server/SessionsConnection"

/** A computer this device shows chats from. */
export type FleetMember = {
  readonly id: string
  readonly name: string
  /** The computer this window runs on (never on the phone). */
  readonly local: boolean
  readonly state: FleetComputerState
  /** When it was last connected (ms since the epoch); now, while it is. */
  readonly lastSeen: number
  /** What it ran when last online; null until then (and for this one). */
  readonly version: FleetComputer["version"]
}

/**
 * Where a device's computers come from: the window's own server (which
 * reaches the others), or the phone's link to the fleet. Each computer's
 * connection is the only thing that retries reaching it; the UI reads.
 */
export type FleetSource = {
  /** Desktop-only preference. The account's device list stays complete. */
  readonly visibility?: {
    readonly isHidden: (id: string) => boolean
    readonly setHidden: (id: string, hidden: boolean) => void
  }
  readonly computers: () => ReadonlyArray<FleetMember>
  /**
   * Whether the computers are known well enough to show a list: the
   * window's at once, the phone's once the relay has listed the account.
   */
  readonly settled: () => boolean
  readonly subscribe: (listener: () => void) => () => void
  /** Computer `id`'s connection, made once and kept; its clients retry on their own. */
  readonly connect: (id: string) => SessionsConnection
}
