// eslint-disable-next-line import/extensions -- noble only exports its modules with the .js path
import { gcm } from "@noble/ciphers/aes.js";
import { fromBase64Url } from "./base64url.ts";
import type { RemoteRole } from "./RemoteRole.ts";

// Pure JavaScript (noble), not the browser's crypto.subtle, which only
// exists on HTTPS pages and localhost: the phone page must also work over
// plain HTTP on a local network.

const IV_BYTES = 12;

/** A pairing's base64url key as bytes, for sealing. */
export const pairingKeyBytes = (key: string): Uint8Array => fromBase64Url(key);

// The sender's role is authenticated with each message, so one end's
// messages can't be played back to it as the other's.
const additionalData = (from: RemoteRole) =>
  new TextEncoder().encode(`simplcode-remote:${from}`);

/** `text` encrypted by `from` with AES-256-GCM: a random IV, then the ciphertext. */
export const seal = (
  key: Uint8Array,
  from: RemoteRole,
  text: string,
): Uint8Array<ArrayBuffer> => {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));

  const ciphertext = gcm(key, iv, additionalData(from)).encrypt(
    new TextEncoder().encode(text),
  );

  const sealed = new Uint8Array(IV_BYTES + ciphertext.length);
  sealed.set(iv);
  sealed.set(ciphertext, IV_BYTES);

  return sealed;
};

/** The text `from` sealed, or null if it doesn't decrypt (wrong key, wrong sender, tampered). */
export const unseal = (
  key: Uint8Array,
  from: RemoteRole,
  sealed: Uint8Array,
): string | null => {
  if (sealed.length <= IV_BYTES) return null;

  try {
    const plain = gcm(
      key,
      sealed.slice(0, IV_BYTES),
      additionalData(from),
    ).decrypt(sealed.slice(IV_BYTES));

    return new TextDecoder().decode(plain);
  } catch {
    return null;
  }
};
