import type { Device, ListedDevice } from "./Device.ts";

/**
 * Messages between a device and the relay itself, on `/v2/connect`
 * (messages for other devices have `t`; these have `type`).
 */
export type FleetControl =
  /** Device to relay, first: who's signed in, and which device this is. */
  | {
      readonly type: "hello";
      readonly token: string;
      readonly device: Device;
    }
  /**
   * Relay to device: every device on the account, connected or not, sent
   * when this one joins and whenever any of them changes.
   */
  | { readonly type: "devices"; readonly devices: ReadonlyArray<ListedDevice> };

/** The relay's path for devices: one connection per device, by account. */
export const FLEET_CONNECT_PATH = "/v2/connect";
