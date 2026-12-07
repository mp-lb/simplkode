import { x25519 } from "@noble/curves/ed25519.js";
import { randomBytes } from "@noble/hashes/utils.js";
import { fromBase64, toBase64 } from "./bytes.ts";
import { cpace } from "./cpace.ts";
import { pairingSecretOf, proofOf, sameProof, sessionKeysOf } from "./keys.ts";
import { MAX_PIN_TRIES, type PairingStore } from "./PairingStore.ts";
import { type SecureChannel, secureChannel } from "./secureChannel.ts";
import type { SecureMessage } from "./SecureMessage.ts";

// Where each phone is: pairing (waiting for its proof), starting a
// connection (waiting for its confirm), or connected securely.
type PhoneState =
  | {
      readonly step: "pairing";
      readonly device: string;
      readonly name: string;
      readonly sid: Uint8Array;
      readonly key: Uint8Array;
    }
  | {
      readonly step: "starting";
      readonly device: string;
      readonly keys: ReturnType<typeof sessionKeysOf>;
    }
  | {
      readonly step: "secure";
      readonly device: string;
      readonly channel: SecureChannel;
    };

/**
 * The computer's side of end-to-end encryption, for every phone at once
 * (by the relay's phone number): pairs new phones with the PIN, starts
 * each connection with fresh keys, and then decrypts what phones send and
 * encrypts what goes to them. Nothing reaches a phone, or comes from one,
 * unencrypted.
 */
export const computerSecurity = (input: {
  readonly store: PairingStore;
  readonly send: (phone: number, message: SecureMessage) => void;
}) => {
  const phones = new Map<number, PhoneState>();

  const refuse = (
    phone: number,
    reason: "unknownPhone" | "wrongPin" | "locked",
  ) => {
    phones.delete(phone);
    input.send(phone, { t: "refuse", reason });
  };

  const handlers: {
    [T in SecureMessage["t"]]?: (
      phone: number,
      message: Extract<SecureMessage, { t: T }>,
    ) => string | null;
  } = {
    pair: (phone, message) => {
      const sid = fromBase64(message.sid);
      const share = fromBase64(message.share);
      if (!sid || sid.length < 16 || !share) return null;

      if (input.store.tries() >= MAX_PIN_TRIES) {
        refuse(phone, "locked");
        return null;
      }

      // Counts as a try until the phone proves it had the PIN.
      input.store.setTries(input.store.tries() + 1);
      const own = cpace({ pin: input.store.pin(), sid, role: "computer" });
      const key = own.finish(share);
      if (!key) return null;
      phones.set(phone, {
        step: "pairing",
        device: message.device,
        name: message.name,
        sid,
        key,
      });

      input.send(phone, {
        t: "paired",
        share: toBase64(own.share),
        proof: toBase64(proofOf(key, "computer")),
      });

      return null;
    },

    pairProof: (phone, message) => {
      const state = phones.get(phone);
      const proof = fromBase64(message.proof);
      if (state?.step !== "pairing" || !proof) return null;
      phones.delete(phone);

      if (!sameProof(proof, proofOf(state.key, "phone"))) {
        refuse(
          phone,
          input.store.tries() >= MAX_PIN_TRIES ? "locked" : "wrongPin",
        );

        return null;
      }

      input.store.setTries(0);
      input.store.addPhone({
        device: state.device,
        name: state.name,
        secret: pairingSecretOf(state.key, state.sid),
      });

      return null;
    },

    start: (phone, message) => {
      const pairingSecret = input.store.secretOf(message.device);
      const phoneKey = fromBase64(message.key);
      const phoneNonce = fromBase64(message.nonce);
      if (!phoneKey || !phoneNonce) return null;

      if (!pairingSecret) {
        refuse(phone, "unknownPhone");
        return null;
      }

      const secret = x25519.utils.randomSecretKey();
      const computerKey = x25519.getPublicKey(secret);
      const computerNonce = randomBytes(16);
      let shared: Uint8Array;

      try {
        shared = x25519.getSharedSecret(secret, phoneKey);
      } catch {
        return null;
      }

      const keys = sessionKeysOf({
        shared,
        pairingSecret,
        phoneKey,
        phoneNonce,
        computerKey,
        computerNonce,
      });

      phones.set(phone, { step: "starting", device: message.device, keys });
      input.send(phone, {
        t: "accept",
        key: toBase64(computerKey),
        nonce: toBase64(computerNonce),
        proof: toBase64(proofOf(keys.proof, "computer")),
      });

      return null;
    },

    confirm: (phone, message) => {
      const state = phones.get(phone);
      const proof = fromBase64(message.proof);
      if (state?.step !== "starting" || !proof) return null;

      if (!sameProof(proof, proofOf(state.keys.proof, "phone"))) {
        phones.delete(phone);
        return null;
      }

      phones.set(phone, {
        step: "secure",
        device: state.device,
        channel: secureChannel({
          send: state.keys.toPhone,
          receive: state.keys.toComputer,
        }),
      });

      return null;
    },

    sealed: (phone, message) => {
      const state = phones.get(phone);
      if (state?.step !== "secure") return null;
      const text = state.channel.open(message.box);
      // Not genuine: this phone's connection can't be trusted any more.
      if (text === null) phones.delete(phone);
      return text;
    },
  };

  return {
    /**
     * Handles a message from `phone`; returns the text inside if it was a
     * genuine sealed message, null otherwise.
     */
    receive: (phone: number, message: SecureMessage): string | null => {
      const handler = handlers[message.t] as
        | ((phone: number, message: SecureMessage) => string | null)
        | undefined;

      return handler ? handler(phone, message) : null;
    },
    /** Encrypts `text` to `phone`; false if it isn't connected securely. */
    send: (phone: number, text: string): boolean => {
      const state = phones.get(phone);
      if (state?.step !== "secure") return false;
      input.send(phone, { t: "sealed", box: state.channel.seal(text) });
      return true;
    },
    /** Whether `phone` is connected securely. */
    isSecure: (phone: number) => phones.get(phone)?.step === "secure",
    /** The phones connected as `device` now. */
    phonesOf: (device: string) =>
      [...phones]
        .filter(([, state]) => state.device === device)
        .map(([phone]) => phone),
    /** `device` was removed: its phones are told to pair again. */
    revoke: (device: string) => {
      for (const [phone, state] of [...phones])
        if (state.device === device) refuse(phone, "unknownPhone");
    },
    /** `phone` went, or must start again. */
    forget: (phone: number) => {
      phones.delete(phone);
    },
    forgetAll: () => phones.clear(),
  };
};
