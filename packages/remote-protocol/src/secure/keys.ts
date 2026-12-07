import { hkdf } from "@noble/hashes/hkdf.js";
import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { concatBytes, utf8ToBytes } from "@noble/hashes/utils.js";

// The labels below keep the app's name from before the rename to simplkode:
// saved pairings and phones on either side of it depend on them.

/** A proof that whoever sent it holds `key`, for `role`. */
export const proofOf = (key: Uint8Array, role: "phone" | "computer") =>
  hmac(sha256, key, utf8ToBytes(`simplcode-proof-${role}`));

/** Compares two proofs without leaking where they differ. */
export const sameProof = (a: Uint8Array, b: Uint8Array) => {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index++)
    difference |= (a[index] ?? 0) ^ (b[index] ?? 0);
  return difference === 0;
};

/** The secret a phone and computer keep after pairing, from CPace's key. */
export const pairingSecretOf = (pakeKey: Uint8Array, sid: Uint8Array) =>
  hkdf(sha256, pakeKey, sid, utf8ToBytes("simplcode-pairing-secret"), 32);

/**
 * One connection's keys: each way's encryption key, and the key the two
 * sides prove themselves with. From a fresh X25519 exchange (`shared`) and
 * the pairing secret, bound to both sides' fresh keys and nonces.
 */
export const sessionKeysOf = (input: {
  readonly shared: Uint8Array;
  readonly pairingSecret: Uint8Array;
  readonly phoneKey: Uint8Array;
  readonly phoneNonce: Uint8Array;
  readonly computerKey: Uint8Array;
  readonly computerNonce: Uint8Array;
}) => {
  const keys = hkdf(
    sha256,
    concatBytes(input.shared, input.pairingSecret),
    concatBytes(
      input.phoneNonce,
      input.computerNonce,
      input.phoneKey,
      input.computerKey,
    ),
    utf8ToBytes("simplcode-session-v1"),
    96,
  );

  return {
    toComputer: keys.slice(0, 32),
    toPhone: keys.slice(32, 64),
    proof: keys.slice(64, 96),
  };
};
