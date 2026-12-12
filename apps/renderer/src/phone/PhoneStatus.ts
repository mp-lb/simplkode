/**
 * Where the phone is: reaching the relay; then, with the account's
 * computers listed, whether any is online (or there are none yet), or why
 * none can be reached (one side needs updating, the phone was removed
 * from the fleet, or the relay refused).
 */
export type PhoneStatus =
  | "connecting"
  | "noComputers"
  | "offline"
  | "connected"
  | "updateComputer"
  | "updatePhone"
  | "removed"
  | "replaced"
  | "unauthorized"
  | "closed"
