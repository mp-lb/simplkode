import type { AccountUser } from "./AccountUser.ts";
import { fromBase64Url } from "./base64url.ts";

/**
 * Who an ID token is for. It came straight from the issuer over HTTPS in
 * the token response, so its claims are read without checking the signature.
 */
export const userFromIdToken = (idToken: string): AccountUser => {
  const claims = JSON.parse(
    new TextDecoder().decode(fromBase64Url(idToken.split(".")[1] ?? "")),
  ) as Record<string, unknown>;

  const text = (value: unknown) =>
    typeof value === "string" && value !== "" ? value : null;

  return {
    id: String(claims.sub),
    email: text(claims.email),
    name: text(claims.name) ?? text(claims.preferred_username),
  };
};
