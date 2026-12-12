import { x25519 } from "@noble/curves/ed25519.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { utf8ToBytes } from "@noble/hashes/utils.js";
import { fromBase64 } from "../secure/bytes.ts";
import type { DeviceKeys } from "./deviceKeys.ts";

/**
 * The secret two devices share without ever pairing: from an X25519
 * exchange of their long-term keys, bound to both ids. Both sides get the
 * same one; it takes the place of a phone's pairing secret in the
 * connection handshake (`sessionKeysOf`). Null if `theirKey` isn't a key.
 */
export const pairSecretOf = (input: {
  readonly mine: DeviceKeys;
  readonly myId: string;
  readonly theirKey: string;
  readonly theirId: string;
}): Uint8Array | null => {
  const secret = fromBase64(input.mine.secret);
  const theirs = fromBase64(input.theirKey);
  if (!secret || !theirs || theirs.length !== 32) return null;
  let shared: Uint8Array;

  try {
    shared = x25519.getSharedSecret(secret, theirs);
  } catch {
    return null;
  }

  const ids = [input.myId, input.theirId].toSorted().join("\n");
  return hkdf(
    sha256,
    shared,
    utf8ToBytes(ids),
    utf8ToBytes("simplkode-fleet-pair-v1"),
    32,
  );
};
