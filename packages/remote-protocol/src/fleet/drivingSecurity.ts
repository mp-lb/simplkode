import { x25519 } from "@noble/curves/ed25519.js";
import { randomBytes } from "@noble/hashes/utils.js";
import { fromBase64, toBase64 } from "../secure/bytes.ts";
import { proofOf, sameProof, sessionKeysOf } from "../secure/keys.ts";
import { type SecureChannel, secureChannel } from "../secure/secureChannel.ts";
import type { SecureMessage } from "../secure/SecureMessage.ts";

/**
 * Where a device's encryption with one computer is: not started, starting,
 * secure, or refused (the computer doesn't allow this device).
 */
export type DrivingSecurityState = "idle" | "starting" | "secure" | "refused";

/**
 * A device's side of end-to-end encryption with one computer it drives:
 * starts each connection with fresh keys, bound to the secret the two
 * share (`pairSecretOf`), then encrypts what it sends and decrypts what it
 * receives. Call `begin` each time the computer is there, `end` when it goes.
 */
export const drivingSecurity = (input: {
  /** This device's id, which the computer checks against the relay's. */
  readonly device: string;
  readonly secret: Uint8Array;
  readonly send: (message: SecureMessage) => void;
  readonly onState: (state: DrivingSecurityState) => void;
}) => {
  let pending: {
    readonly secret: Uint8Array;
    readonly key: Uint8Array;
    readonly nonce: Uint8Array;
  } | null = null;
  let channel: SecureChannel | null = null;

  const accept = (key: string, nonce: string, proof: string) => {
    if (!pending) return;
    const computerKey = fromBase64(key);
    const computerNonce = fromBase64(nonce);
    const theirProof = fromBase64(proof);
    if (!computerKey || !computerNonce || !theirProof) return;
    let shared: Uint8Array;

    try {
      shared = x25519.getSharedSecret(pending.secret, computerKey);
    } catch {
      return;
    }

    const keys = sessionKeysOf({
      shared,
      pairingSecret: input.secret,
      phoneKey: pending.key,
      phoneNonce: pending.nonce,
      computerKey,
      computerNonce,
    });

    // Only the computer that shares our secret can make this proof.
    if (!sameProof(theirProof, proofOf(keys.proof, "computer"))) return;
    input.send({ t: "confirm", proof: toBase64(proofOf(keys.proof, "phone")) });
    pending = null;
    channel = secureChannel({ send: keys.toComputer, receive: keys.toPhone });
    input.onState("secure");
  };

  return {
    /** The computer is there: start a connection. */
    begin: () => {
      const secret = x25519.utils.randomSecretKey();
      const key = x25519.getPublicKey(secret);
      const nonce = randomBytes(16);
      pending = { secret, key, nonce };
      channel = null;
      input.onState("starting");
      input.send({
        t: "start",
        device: input.device,
        key: toBase64(key),
        nonce: toBase64(nonce),
      });
    },
    /** Handles a message from the computer; returns the text in a genuine sealed one. */
    receive: (message: SecureMessage): string | null => {
      if (message.t === "accept")
        accept(message.key, message.nonce, message.proof);
      else if (message.t === "refuse") {
        pending = null;
        channel = null;
        input.onState("refused");
      } else if (message.t === "sealed") {
        const text = channel?.open(message.box) ?? null;

        if (channel && text === null) {
          channel = null;
          input.onState("idle");
        }

        return text;
      }

      return null;
    },
    /** Encrypts `text` to the computer; false if not connected securely. */
    send: (text: string): boolean => {
      if (!channel) return false;
      input.send({ t: "sealed", box: channel.seal(text) });
      return true;
    },
    /** The computer went: this connection's keys are done. */
    end: () => {
      pending = null;
      channel = null;
      input.onState("idle");
    },
  };
};
