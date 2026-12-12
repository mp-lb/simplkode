import type { ListedDevice } from "./Device.ts";
import { parseDevice } from "./parseDevice.ts";

/** The devices in a relay's `devices` message, skipping any that aren't. */
export const parseListedDevices = (value: unknown): Array<ListedDevice> =>
  Array.isArray(value)
    ? value.flatMap((item: unknown) => {
        const device = parseDevice(item);
        const record = item as { online?: unknown; lastSeen?: unknown };
        return device &&
          typeof record.online === "boolean" &&
          typeof record.lastSeen === "number"
          ? [{ ...device, online: record.online, lastSeen: record.lastSeen }]
          : [];
      })
    : [];
