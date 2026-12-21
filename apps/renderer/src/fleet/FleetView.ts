import type { SessionId } from "@mp-lb/simplkode-sessions"
import type { FleetMember, FleetSource } from "./FleetSource"

/** The fleet as the UI reads it, beside the connection that routes to it. */
export type FleetView = Pick<FleetSource, "visibility"> & {
  readonly members: () => ReadonlyArray<FleetMember>
  /** The computer a chat belongs to, if it's known. */
  readonly computerOf: (id: SessionId) => string | null
  /** The computer new chats start on. */
  readonly newChatsOn: () => string | null
  readonly setNewChatsOn: (id: string) => void
  readonly subscribe: (listener: () => void) => () => void
}
