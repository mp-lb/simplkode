import { toBase64Url } from "./base64url.ts";

/**
 * A random OAuth `state`, to match the sign-in page's answer to the request.
 * (Not crypto.randomUUID, which plain-HTTP pages don't have.)
 */
export const newState = (): string =>
  toBase64Url(crypto.getRandomValues(new Uint8Array(16)));
