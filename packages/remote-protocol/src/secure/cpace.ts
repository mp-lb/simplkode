import { ristretto255, ristretto255_hasher } from "@noble/curves/ed25519.js";
import { sha512 } from "@noble/hashes/sha2.js";
import { concatBytes, randomBytes, utf8ToBytes } from "@noble/hashes/utils.js";

// The labels in this folder keep the app's name from before the rename to
// simplkode: phones and computers on either side of it must agree on them.
const DST = "simplcode-cpace-ristretto255-v1";

/** A pairing PIN: six digits. */
export const isPin = (pin: string) => /^\d{6}$/.test(pin);

/**
 * One side of CPace (a balanced PAKE) on ristretto255: both sides hash the
 * PIN and session id `sid` to a generator, exchange `share`s, and get the
 * same key from `finish` only if their PINs match. Someone in the middle
 * learns nothing they could test PINs against offline: each run lets them
 * try one guess. The phone's share comes first in the transcript.
 */
export const cpace = (input: {
  readonly pin: string;
  readonly sid: Uint8Array;
  readonly role: "phone" | "computer";
}) => {
  const generator = ristretto255_hasher.hashToCurve(
    concatBytes(utf8ToBytes(input.pin), input.sid),
    { DST },
  );

  const secret = ristretto255_hasher.hashToScalar(randomBytes(64));
  const share = generator.multiply(secret).toBytes();

  return {
    share,
    /** The shared key, or null if `otherShare` isn't a valid share. */
    finish: (otherShare: Uint8Array): Uint8Array | null => {
      let other: InstanceType<typeof ristretto255.Point>;

      try {
        other = ristretto255.Point.fromBytes(otherShare);
      } catch {
        return null;
      }

      const shared = other.multiply(secret);
      if (shared.is0()) return null;

      const [phone, computer] =
        input.role === "phone" ? [share, otherShare] : [otherShare, share];

      return sha512(
        concatBytes(
          utf8ToBytes(`${DST}-key`),
          input.sid,
          shared.toBytes(),
          phone,
          computer,
        ),
      ).slice(0, 32);
    },
  };
};
