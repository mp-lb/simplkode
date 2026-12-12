import type { SecureMessage } from "../secure/SecureMessage.ts";
import type { DeviceLinkStatus } from "./connectDevice.ts";
import type { ListedDevice } from "./Device.ts";

/**
 * One side of a device's part in the fleet (driving computers, or serving
 * devices), fed by the device's one relay connection (`joinFleet`).
 */
export interface FleetPart {
  /** A message for this side, from `from`. */
  readonly receive: (from: string, message: SecureMessage) => void;
  /** The account's devices, whenever the relay lists them. */
  readonly onDevices: (devices: ReadonlyArray<ListedDevice>) => void;
  /** The relay connection's status, whenever it changes. */
  readonly onLinkStatus: (status: DeviceLinkStatus) => void;
  readonly close: () => void;
}

/** Sends a message to a device, from this side. */
export type FleetSend = (to: string, message: SecureMessage) => void;
