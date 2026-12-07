import { chacha20poly1305 } from "@noble/ciphers/chacha.js";
import { utf8ToBytes } from "@noble/hashes/utils.js";
import { fromBase64, toBase64 } from "./bytes.ts";

// Messages arrive in order, so each way counts its messages for nonces.
const nonceOf = (count: number) => {
  const nonce = new Uint8Array(12);
  new DataView(nonce.buffer).setBigUint64(4, BigInt(count));
  return nonce;
};

/**
 * Encrypts what one side sends and decrypts what it receives, with
 * ChaCha20-Poly1305 and a key each way. A message that fails to decrypt
 * (tampered, replayed, reordered or dropped) breaks the channel for good.
 */
export const secureChannel = (keys: {
  readonly send: Uint8Array;
  readonly receive: Uint8Array;
}) => {
  let sent = 0;
  let received = 0;
  let broken = false;

  return {
    seal: (text: string): string =>
      toBase64(
        chacha20poly1305(keys.send, nonceOf(sent++)).encrypt(utf8ToBytes(text)),
      ),
    /** The text in `box`, or null (and broken from then on) if it isn't genuine. */
    open: (box: string): string | null => {
      if (broken) return null;
      const bytes = fromBase64(box);

      try {
        if (!bytes) throw new Error("Not base64");

        const plain = chacha20poly1305(keys.receive, nonceOf(received)).decrypt(
          bytes,
        );

        received++;
        return new TextDecoder().decode(plain);
      } catch {
        broken = true;
        return null;
      }
    },
  };
};

export type SecureChannel = ReturnType<typeof secureChannel>;
