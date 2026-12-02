// eslint-disable-next-line import/extensions -- noble only exports its modules with the .js path
import { sha256 } from "@noble/hashes/sha2.js";
import { fromBase64Url, toBase64Url } from "./base64url.ts";

/**
 * What a phone and a bridge share once paired: the relay that joins them
 * and a secret key. The key encrypts everything end to end; the relay only
 * sees the channel, which is derived from the key and reveals nothing of it.
 */
export interface RemotePairing {
  /** The relay's WebSocket address, such as `ws://127.0.0.1:4790`. */
  readonly relayUrl: string;
  /** 32 random bytes, base64url. */
  readonly key: string;
}

/** A new pairing on `relayUrl`, with a fresh random key. */
export const newPairing = (relayUrl: string): RemotePairing => ({
  relayUrl,
  key: toBase64Url(crypto.getRandomValues(new Uint8Array(32))),
});

/**
 * The link a phone opens to pair: the phone page's address, with the relay
 * and key in the fragment, which browsers never send to the page's server.
 */
export const pairingLink = (webUrl: string, pairing: RemotePairing): string => {
  const url = new URL(webUrl);
  url.hash = new URLSearchParams({
    r: pairing.relayUrl,
    k: pairing.key,
  }).toString();

  return url.toString();
};

/** The pairing in a link's fragment (or a bare fragment), or null if it has none. */
export const readPairingLink = (linkOrHash: string): RemotePairing | null => {
  const hash = linkOrHash.includes("#")
    ? linkOrHash.slice(linkOrHash.indexOf("#") + 1)
    : linkOrHash;

  const params = new URLSearchParams(hash);
  const relayUrl = params.get("r");
  const key = params.get("k");
  if (!relayUrl || !key) return null;

  try {
    if (fromBase64Url(key).length !== 32) return null;
    new URL(relayUrl);
  } catch {
    return null;
  }

  return { relayUrl, key };
};

/** The channel the relay joins a pairing's two ends on: a hash of the key, 22 characters. */
export const channelOf = (pairing: RemotePairing): string =>
  toBase64Url(
    sha256(new TextEncoder().encode(`simplcode-remote-channel:${pairing.key}`)),
  ).slice(0, 22);

/** Whether a string looks like a channel: what the relay accepts. */
export const isChannel = (value: string): boolean =>
  /^[A-Za-z0-9_-]{22}$/.test(value);
