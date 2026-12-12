import { x25519 } from "@noble/curves/ed25519.js";
import { fromBase64, toBase64 } from "../secure/bytes.ts";

/**
 * A device's keys: an X25519 key pair it makes once and keeps. `key`, the
 * public half, is what the relay lists for it; `secret` never leaves it.
 */
export interface DeviceKeys {
  readonly secret: string;
  readonly key: string;
}

/** New keys for a device that has none. */
export const newDeviceKeys = (): DeviceKeys => {
  const secret = x25519.utils.randomSecretKey();
  return {
    secret: toBase64(secret),
    key: toBase64(x25519.getPublicKey(secret)),
  };
};

/** Whether `keys` are a valid pair (as read back from storage). */
export const validDeviceKeys = (keys: DeviceKeys) => {
  const secret = fromBase64(keys.secret);
  return (
    secret !== null &&
    secret.length === 32 &&
    toBase64(x25519.getPublicKey(secret)) === keys.key
  );
};
