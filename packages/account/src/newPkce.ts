// eslint-disable-next-line import/extensions -- noble only exports its modules with the .js path
import { sha256 } from "@noble/hashes/sha2.js";
import { toBase64Url } from "./base64url.ts";

// noble, not crypto.subtle, which browsers only offer on HTTPS pages and
// localhost: the phone page also runs over plain HTTP on a local network.

/** A PKCE verifier (kept) and its S256 challenge (sent to sign in). */
export const newPkce = () => {
  const verifier = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = toBase64Url(sha256(new TextEncoder().encode(verifier)));

  return { verifier, challenge };
};
