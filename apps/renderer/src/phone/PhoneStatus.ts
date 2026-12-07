import type { EndpointStatus } from "@mp-lb/simplkode-remote-protocol"

/**
 * Where the phone is: the relay connection's status until the computer is
 * there; then securing the connection (or needing the PIN, or pairing),
 * checking the computer's version, and `connected`, or one side needs
 * updating to talk to the other.
 */
export type PhoneStatus =
  | Exclude<EndpointStatus, "connected">
  | "securing"
  | "needsPin"
  | "pairing"
  | "checking"
  | "connected"
  | "updateComputer"
  | "updatePhone"
