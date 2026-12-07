import type { EndpointStatus } from "@mp-lb/simplcode-remote-protocol"

/**
 * Where the phone is: the relay connection's status, except that once the
 * computer is there it's `checking` its version, then `connected`, or one
 * side needs updating to talk to the other.
 */
export type PhoneStatus =
  | EndpointStatus
  | "checking"
  | "updateComputer"
  | "updatePhone"
