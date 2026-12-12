import {
  parseSecureMessage,
  type SecureMessage,
} from "../secure/SecureMessage.ts";

/**
 * Which way a message goes between two devices: to the computer that
 * serves chats, or back to the device driving it. A computer can be both
 * at once with the same device (two computers drive each other), so every
 * message says.
 */
export type FleetDirection = "toComputer" | "toDevice";

/**
 * A secure message between two devices. The sender names the device it's
 * for in `peer`; the relay delivers it with `peer` naming the sender
 * instead. The relay reads only `t`, `peer` and `dir`.
 */
export type FleetMessage = SecureMessage & {
  readonly peer: string;
  readonly dir: FleetDirection;
};

const isDeviceId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= 64;

/** The fleet message in a value, or null if it isn't one. */
export const parseFleetMessage = (value: unknown): FleetMessage | null => {
  const message = parseSecureMessage(value);
  const { peer, dir } = (value ?? {}) as { peer?: unknown; dir?: unknown };
  if (!message || !isDeviceId(peer)) return null;
  if (dir !== "toComputer" && dir !== "toDevice") return null;
  // A v1 field the relay adds for phones; it has no place here.
  const rest: SecureMessage & { phone?: number } = { ...message };
  delete rest.phone;
  return { ...rest, peer, dir };
};
