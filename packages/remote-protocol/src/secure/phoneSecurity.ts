import { x25519 } from "@noble/curves/ed25519.js";
import { randomBytes } from "@noble/hashes/utils.js";
import { fromBase64, toBase64 } from "./bytes.ts";
import { cpace, isPin } from "./cpace.ts";
import { pairingSecretOf, proofOf, sameProof, sessionKeysOf } from "./keys.ts";
import { type SecureChannel, secureChannel } from "./secureChannel.ts";
import type { RefuseReason, SecureMessage } from "./SecureMessage.ts";

/** What a phone keeps once paired: its id, and the secret it shares with the computer. */
export type StoredPairing = {
  readonly device: string;
  readonly secret: string;
};

/**
 * Where the phone's encryption is: not connected, needing the PIN (and why
 * again, if it was refused), pairing, starting a connection, or secure.
 */
export type PhoneSecurityState =
  | { readonly step: "idle" }
  | { readonly step: "needsPin"; readonly problem: RefuseReason | null }
  | { readonly step: "pairing" }
  | { readonly step: "starting" }
  | { readonly step: "secure" };

type Pending =
  | {
      readonly step: "pairing";
      readonly device: string;
      readonly sid: Uint8Array;
      readonly finish: (share: Uint8Array) => Uint8Array | null;
    }
  | {
      readonly step: "starting";
      readonly pairing: StoredPairing;
      readonly secret: Uint8Array;
      readonly key: Uint8Array;
      readonly nonce: Uint8Array;
    };

/**
 * The phone's side of end-to-end encryption: pairs with the computer once
 * with the PIN, then starts each connection with fresh keys, after which it
 * encrypts what it sends and decrypts what it receives. Call `begin` each
 * time the computer is there, and `end` when it goes.
 */
export const phoneSecurity = (input: {
  readonly send: (message: SecureMessage) => void;
  readonly pairing: {
    readonly read: () => StoredPairing | null;
    readonly write: (pairing: StoredPairing | null) => void;
  };
  /** How the computer lists this phone, such as "iPhone, Safari". */
  readonly deviceName: string;
  readonly onState: (state: PhoneSecurityState) => void;
}) => {
  let pending: Pending | null = null;
  let channel: SecureChannel | null = null;

  const setState = (state: PhoneSecurityState) => input.onState(state);

  const needsPin = (problem: RefuseReason | null) => {
    pending = null;
    channel = null;
    setState({ step: "needsPin", problem });
  };

  const start = (pairing: StoredPairing) => {
    const pairingSecret = fromBase64(pairing.secret);
    if (!pairingSecret) return needsPin(null);
    const secret = x25519.utils.randomSecretKey();
    const key = x25519.getPublicKey(secret);
    const nonce = randomBytes(16);
    pending = { step: "starting", pairing, secret, key, nonce };
    setState({ step: "starting" });
    input.send({
      t: "start",
      device: pairing.device,
      key: toBase64(key),
      nonce: toBase64(nonce),
    });
  };

  const onPaired = (share: string, proof: string) => {
    if (pending?.step !== "pairing") return;
    const { device, sid, finish } = pending;
    const otherShare = fromBase64(share);
    const key = otherShare && finish(otherShare);
    const theirProof = fromBase64(proof);

    // A different PIN gives a different key, so the proof won't match.
    if (!key || !theirProof || !sameProof(theirProof, proofOf(key, "computer")))
      return needsPin("wrongPin");

    input.send({ t: "pairProof", proof: toBase64(proofOf(key, "phone")) });
    const pairing = { device, secret: toBase64(pairingSecretOf(key, sid)) };
    input.pairing.write(pairing);
    start(pairing);
  };

  const onAccept = (key: string, nonce: string, proof: string) => {
    if (pending?.step !== "starting") return;
    const computerKey = fromBase64(key);
    const computerNonce = fromBase64(nonce);
    const theirProof = fromBase64(proof);
    const pairingSecret = fromBase64(pending.pairing.secret);
    if (!computerKey || !computerNonce || !theirProof || !pairingSecret) return;
    let shared: Uint8Array;

    try {
      shared = x25519.getSharedSecret(pending.secret, computerKey);
    } catch {
      return;
    }

    const keys = sessionKeysOf({
      shared,
      pairingSecret,
      phoneKey: pending.key,
      phoneNonce: pending.nonce,
      computerKey,
      computerNonce,
    });

    // Only the computer holding our pairing secret can make this proof.
    if (!sameProof(theirProof, proofOf(keys.proof, "computer"))) return;
    input.send({ t: "confirm", proof: toBase64(proofOf(keys.proof, "phone")) });
    pending = null;
    channel = secureChannel({ send: keys.toComputer, receive: keys.toPhone });
    setState({ step: "secure" });
  };

  return {
    /** The computer is there: start a connection, or ask for the PIN. */
    begin: () => {
      const pairing = input.pairing.read();
      if (pairing) start(pairing);
      else needsPin(null);
    },
    /** Pairs with the computer using `pin`; false if it isn't six digits. */
    pair: (pin: string): boolean => {
      if (!isPin(pin)) return false;
      const device = toBase64(randomBytes(16));
      const sid = randomBytes(16);
      const own = cpace({ pin, sid, role: "phone" });
      pending = { step: "pairing", device, sid, finish: own.finish };
      setState({ step: "pairing" });
      input.send({
        t: "pair",
        device,
        name: input.deviceName,
        sid: toBase64(sid),
        share: toBase64(own.share),
      });

      return true;
    },
    /** Handles a message from the computer; returns the text in a genuine sealed one. */
    receive: (message: SecureMessage): string | null => {
      switch (message.t) {
        case "paired":
          onPaired(message.share, message.proof);
          return null;
        case "accept":
          onAccept(message.key, message.nonce, message.proof);
          return null;
        case "refuse":
          if (message.reason === "unknownPhone") input.pairing.write(null);
          needsPin(message.reason);
          return null;

        case "sealed": {
          const text = channel?.open(message.box) ?? null;

          if (channel && text === null) {
            channel = null;
            setState({ step: "idle" });
          }

          return text;
        }

        default:
          return null;
      }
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
      setState({ step: "idle" });
    },
  };
};
