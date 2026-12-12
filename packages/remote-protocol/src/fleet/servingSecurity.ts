import { x25519 } from "@noble/curves/ed25519.js";
import { randomBytes } from "@noble/hashes/utils.js";
import { fromBase64, toBase64 } from "../secure/bytes.ts";
import { proofOf, sameProof, sessionKeysOf } from "../secure/keys.ts";
import { type SecureChannel, secureChannel } from "../secure/secureChannel.ts";
import type { SecureMessage } from "../secure/SecureMessage.ts";

type PeerState =
  | {
      readonly step: "starting";
      readonly keys: ReturnType<typeof sessionKeysOf>;
    }
  | { readonly step: "secure"; readonly channel: SecureChannel };

/**
 * A computer's side of end-to-end encryption with the fleet's devices, by
 * device id: starts each device's connection with fresh keys, bound to the
 * secret the two share (`secretWith`, null for a device that isn't allowed,
 * which is refused), then decrypts what it sends and encrypts what goes to
 * it. The handshake is remote control's: `start` → `accept` → `confirm`.
 */
export const servingSecurity = (input: {
  readonly secretWith: (device: string) => Uint8Array | null;
  readonly send: (device: string, message: SecureMessage) => void;
}) => {
  const peers = new Map<string, PeerState>();

  const start = (
    device: string,
    message: Extract<SecureMessage, { t: "start" }>,
  ) => {
    const pairingSecret = input.secretWith(device);
    const phoneKey = fromBase64(message.key);
    const phoneNonce = fromBase64(message.nonce);
    if (!phoneKey || !phoneNonce) return;

    // `device` in the message must be the sender the relay names.
    if (!pairingSecret || message.device !== device) {
      peers.delete(device);
      input.send(device, { t: "refuse", reason: "unknownPhone" });
      return;
    }

    const secret = x25519.utils.randomSecretKey();
    const computerKey = x25519.getPublicKey(secret);
    const computerNonce = randomBytes(16);
    let shared: Uint8Array;

    try {
      shared = x25519.getSharedSecret(secret, phoneKey);
    } catch {
      return;
    }

    const keys = sessionKeysOf({
      shared,
      pairingSecret,
      phoneKey,
      phoneNonce,
      computerKey,
      computerNonce,
    });

    peers.set(device, { step: "starting", keys });
    input.send(device, {
      t: "accept",
      key: toBase64(computerKey),
      nonce: toBase64(computerNonce),
      proof: toBase64(proofOf(keys.proof, "computer")),
    });
  };

  const confirm = (device: string, proof: string) => {
    const state = peers.get(device);
    const theirs = fromBase64(proof);
    if (state?.step !== "starting" || !theirs) return;

    if (!sameProof(theirs, proofOf(state.keys.proof, "phone"))) {
      peers.delete(device);
      return;
    }

    peers.set(device, {
      step: "secure",
      channel: secureChannel({
        send: state.keys.toPhone,
        receive: state.keys.toComputer,
      }),
    });
  };

  return {
    /**
     * Handles a message from `device`; returns the text inside if it was a
     * genuine sealed message, null otherwise.
     */
    receive: (device: string, message: SecureMessage): string | null => {
      if (message.t === "start") start(device, message);
      else if (message.t === "confirm") confirm(device, message.proof);
      else if (message.t === "sealed") {
        const state = peers.get(device);
        if (state?.step !== "secure") return null;
        const text = state.channel.open(message.box);
        // Not genuine: this device's connection can't be trusted any more.
        if (text === null) peers.delete(device);
        return text;
      }

      return null;
    },
    /** Encrypts `text` to `device`; false if it isn't connected securely. */
    send: (device: string, text: string): boolean => {
      const state = peers.get(device);
      if (state?.step !== "secure") return false;
      input.send(device, { t: "sealed", box: state.channel.seal(text) });
      return true;
    },
    isSecure: (device: string) => peers.get(device)?.step === "secure",
    /** `device` was removed: it's refused, and must start again. */
    refuse: (device: string) => {
      peers.delete(device);
      input.send(device, { t: "refuse", reason: "unknownPhone" });
    },
    /** `device` went, or must start again. */
    forget: (device: string) => {
      peers.delete(device);
    },
    forgetAll: () => peers.clear(),
  };
};
