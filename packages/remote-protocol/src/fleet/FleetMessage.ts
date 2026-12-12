import {
  parseSecureMessage,
  type SecureMessage,
} from "../secure/SecureMessage.ts";

/**
 * A secure message between two devices. The sender names the device it's
 * for in `peer`; the relay delivers it with `peer` naming the sender
 * instead. The relay reads only `t` and `peer`.
 */
export type FleetMessage = SecureMessage & { readonly peer: string };

const isDeviceId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= 64;

/** The fleet message in a value, or null if it isn't one. */
export const parseFleetMessage = (value: unknown): FleetMessage | null => {
  const message = parseSecureMessage(value);
  const peer = (value as { peer?: unknown } | null)?.peer;
  if (!message || !isDeviceId(peer)) return null;
  const { phone: _, ...rest } = message as SecureMessage & { phone?: number };
  return { ...rest, peer };
};
