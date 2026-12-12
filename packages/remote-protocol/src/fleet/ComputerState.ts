/**
 * Where this device stands with one computer, the only thing the UI reads
 * about it: connecting (or trying again), online (encrypted, and versions
 * agree), offline (not connected to the relay), needs an update (which
 * side), or not allowed (the computer refused this device).
 */
export type ComputerState =
  | { readonly status: "connecting" }
  | { readonly status: "online" }
  | { readonly status: "offline" }
  | {
      readonly status: "needsUpdate";
      readonly update: "computer" | "thisDevice";
    }
  | { readonly status: "notAllowed" };

/** A computer in the fleet, as a device that drives it sees it. */
export interface FleetComputer {
  readonly id: string;
  readonly name: string;
  /** When it was last connected (ms since the epoch); now, while it is. */
  readonly lastSeen: number;
  readonly state: ComputerState;
}
